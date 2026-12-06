"""Generate data/raw/MANIFEST.md (inventory of every raw export) and data/raw/gid_map.csv.

Phase 0, tasks 1 and 2. Stdlib only (the workbook is inspected through its zip/XML parts,
which is enough for sheet names and used ranges). Deterministic output: re-running on
unchanged inputs produces an identical file.

Usage:  python ingest/raw_manifest.py            # writes data/raw/MANIFEST.md and gid_map.csv
        python ingest/raw_manifest.py --check    # exit 1 if either is stale
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = RAW / "MANIFEST.md"

FIRST_SEASON, LAST_SEASON = 2011, 2026

# What docs/PLAN.md Phase 0 expects. (sheet name, tabs) for Drive; Gridiron Report is
# optional Phase 7 and deliberately absent.
EXPECTED_DRIVE = {
    "indexes": [
        "DATA_Boxscore",
        "DATA_Boxscore_Playoffs",
        "DATA_Player_Index",
        "DATA_Team_Index",
        "DATA_Season_Index",
        "DATA_Owners_Index",
        "DATA_Awards",
        "DATA_Transactions",
    ],
    "seasons": [f"DATA_{y}" for y in range(2011, 2025)],
}
EXPECTED_COUNTS = {"teams": 8, "owners": 10}
EXPECTED_OTHER = [
    "workbook/Weekly Scoring All Seasons.xlsx",
    "espn/2025/season.json",
    "espn/2026/season.json",
    "images/manifest.csv",
]
IGNORED_NAMES = {"desktop.ini", "MANIFEST.md", "gid_map.csv"}
GID_MAP = RAW / "gid_map.csv"

# docs/data-audit.md §4: index sheets, their Drive IDs, and the tabs (gid where the audit gives
# one). None = gid not in the audit; resolved below from legacy page calls (gviz default gid 0).
AUDIT_INDEXES: dict[str, tuple[str, dict[str, str | None]]] = {
    "DATA_Boxscore": ("1i8cIG7hqDObRI22nu-6brba-uN7gntTtcwqS3_zu6io", {"Entries": "0", "Finals": "1736505371"}),
    "DATA_Boxscore_Playoffs": (
        "1Kg8lIOO26g6onbiObGNFudKLWzmNYUtiEYQ72rw1yts",
        {"Entries": None, "Final": "1021485839"},
    ),
    "DATA_Player_Index": (
        "1Ymgh8zdDIAStSANGvh2FEH2wQAcMZmVK704BFZUSOp4",
        {"Index": None, "Scoring": "2139404852", "Playoff Scoring": "164596", "Championship Scoring": "433464752"},
    ),
    "DATA_Team_Index": ("1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY", {"Index": None}),
    "DATA_Season_Index": ("1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4", {"Index": None}),
    "DATA_Owners_Index": ("10cqIJpoWFq-5iu2k4rvHdmuyX7uCIZgMXiccoc5PYWc", {"Index": None}),
    "DATA_Awards": ("19fWiArFs7jgH3d6XadUBgEJ3GZTNogVnDwu1Sy-DMNA", {"Sheet1": None}),
    "DATA_Transactions": ("19heyNbqTXKXR7pYh8mB0PShnIcjp9AFRRXOR2ppRmaY", {"Sheet1": None}),
}
DRIVE_ID_RE = re.compile(r"\b1[A-Za-z0-9_-]{43}\b")
GID_LITERAL_RE = re.compile(r"""gid\s*=\s*["']?(\d+)["']?""", re.I)


# ---------------------------------------------------------------- helpers
def rel(p: Path) -> str:
    return p.relative_to(RAW).as_posix()


def fmt_years(years: set[int], show_gaps: bool = True) -> str:
    years = {y for y in years if FIRST_SEASON <= y <= LAST_SEASON}
    if not years:
        return "—"
    lo, hi = min(years), max(years)
    gaps = [y for y in range(lo, hi + 1) if y not in years] if show_gaps else []
    s = f"{lo}–{hi}" if lo != hi else str(lo)
    return s + (f" (missing {', '.join(map(str, gaps))})" if gaps else "")


def split_sheet_tab(stem: str) -> tuple[str, str]:
    """'DATA_Boxscore - Entries' -> ('DATA_Boxscore', 'Entries')."""
    sheet, sep, tab = stem.rpartition(" - ")
    return (sheet, tab) if sep else (stem, "")


def read_csv(path: Path) -> list[list[str]]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return list(csv.reader(fh))


def is_key_value(rows: list[list[str]]) -> bool:
    """Key/value tabs (Stats, Standings) have exactly two columns and no header row."""
    return bool(rows) and all(len(r) <= 2 for r in rows) and rows[0][0].islower()


def csv_years(path: Path, rows: list[list[str]], kv: bool) -> set[int]:
    years: set[int] = set()
    sheet, _ = split_sheet_tab(path.stem)
    if m := re.fullmatch(r"DATA_(\d{4})", sheet):  # season files are one year by name
        return {int(m.group(1))}
    if not rows:
        return years
    if kv:
        for r in rows:
            if len(r) == 2 and r[0].strip().lower() == "year" and r[1].isdigit():
                years.add(int(r[1]))
        return years
    header = [h.strip().lower() for h in rows[0]]
    year_cols = [i for i, h in enumerate(header) if h in ("year", "award year")]
    for r in rows[1:]:
        for i in year_cols:
            if i < len(r) and r[i].strip().isdigit():
                years.add(int(r[i]))
    # '2011 Points'-style headers (team Scoring tabs)
    for h in rows[0]:
        if m := re.match(r"(\d{4}) ", h):
            years.add(int(m.group(1)))
    # ownership history 'CC:w3s2017,w7s2019'
    if "ownership history" in header:
        i = header.index("ownership history")
        for r in rows[1:]:
            years.update(int(y) for y in re.findall(r"s(\d{4})", r[i] if i < len(r) else ""))
    return years


# ---------------------------------------------------------------- sections
def drive_section() -> tuple[list[str], list[str]]:
    lines: list[str] = []
    missing: list[str] = []
    drive = RAW / "drive"
    for folder in sorted(p for p in drive.iterdir() if p.is_dir()):
        files = sorted(f for f in folder.glob("*.csv"))
        sheets: dict[str, list[Path]] = defaultdict(list)
        for f in files:
            sheets[split_sheet_tab(f.stem)[0]].append(f)
        lines += [
            f"### `drive/{folder.name}/` — {len(sheets)} sheets, {len(files)} tab CSVs",
            "",
            "| Sheet | Tab | Format | Data rows | Cols | Years | Header / first keys |",
            "|---|---|---|---:|---:|---|---|",
        ]
        for sheet in sorted(sheets):
            for f in sheets[sheet]:
                rows = read_csv(f)
                kv = is_key_value(rows)
                n = len(rows) if kv else max(len(rows) - 1, 0)
                cols = 2 if kv else (len(rows[0]) if rows else 0)
                if kv:
                    preview = ", ".join(r[0] for r in rows[:6] if r)
                else:
                    head = rows[0] if rows else []
                    preview = ", ".join(head[:8]) + (f", … (+{len(head) - 8})" if len(head) > 8 else "")
                tab = split_sheet_tab(f.stem)[1]
                fmt = "key/value" if kv else "table"
                # Ownership history stores only tenure start/end years, so gaps are not gaps.
                ranges_only = bool(rows) and "ownership history" in [h.lower() for h in rows[0]]
                yrs = fmt_years(csv_years(f, rows, kv), show_gaps=not ranges_only)
                lines.append(f"| {sheet} | {tab} | {fmt} | {n} | {cols} | {yrs} | {preview.replace('|', '¦')} |")
        lines.append("")
        for want in EXPECTED_DRIVE.get(folder.name, []):
            if want not in sheets:
                missing.append(f"`drive/{folder.name}/{want}` (no tab CSVs found)")
        if folder.name in EXPECTED_COUNTS and len(sheets) != EXPECTED_COUNTS[folder.name]:
            missing.append(
                f"`drive/{folder.name}/`: expected {EXPECTED_COUNTS[folder.name]} sheets, found {len(sheets)}"
            )
    for want in EXPECTED_DRIVE:
        if not (drive / want).is_dir():
            missing.append(f"`drive/{want}/` folder")
    if not any((drive / "players-sample").glob("*.csv")):
        missing.append("`drive/players-sample/` (no player files)")
    return lines, missing


def workbook_section() -> list[str]:
    ns = {
        "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
        "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
        "pr": "http://schemas.openxmlformats.org/package/2006/relationships",
    }
    lines: list[str] = []
    for path in sorted((RAW / "workbook").glob("*.xlsx")):
        with zipfile.ZipFile(path) as z:
            wb = ET.fromstring(z.read("xl/workbook.xml"))
            rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
            target = {r.get("Id"): r.get("Target") for r in rels.findall("pr:Relationship", ns)}
            lines += [
                f"### `{rel(path)}` — {path.stat().st_size:,} bytes",
                "",
                "| Sheet | Used range | Rows |",
                "|---|---|---:|",
            ]
            for s in wb.find("m:sheets", ns):
                name = s.get("name")
                t = target[s.get(f"{{{ns['r']}}}id")].lstrip("/")
                t = t if t.startswith("xl/") else f"xl/{t}"
                # Only the <dimension> element is needed; stop parsing at the first <row>.
                ref = "?"
                with z.open(t) as fh:
                    for _, el in ET.iterparse(fh, events=("start",)):
                        tag = el.tag.rsplit("}", 1)[-1]
                        if tag == "dimension":
                            ref = el.get("ref", "?")
                            break
                        if tag == "sheetData":
                            break
                m = re.search(r":[A-Z]+(\d+)$", ref)
                lines.append(f"| {name} | {ref} | {m.group(1) if m else '—'} |")
            lines.append("")
    return lines


def espn_section() -> list[str]:
    lines = [
        "| File | seasonId | scoringPeriodId | Teams | Members | Schedule rows | matchupPeriodIds | Top-level keys |",
        "|---|---:|---:|---:|---:|---:|---|---|",
    ]
    for path in sorted((RAW / "espn").rglob("*.json")):
        d = json.loads(path.read_text(encoding="utf-8"))
        sched = d.get("schedule", [])
        mp = sorted({g.get("matchupPeriodId") for g in sched if g.get("matchupPeriodId") is not None})
        mps = f"{mp[0]}–{mp[-1]}" if mp else "—"
        lines.append(
            f"| `{rel(path)}` | {d.get('seasonId', '—')} | {d.get('scoringPeriodId', '—')} | "
            f"{len(d.get('teams', []))} | {len(d.get('members', []))} | {len(sched)} | {mps} | "
            f"{', '.join(sorted(d))} |"
        )
    return lines + [""]


def forms_section() -> list[str]:
    files = sorted((RAW / "forms").glob("*/issue-*.json"), key=lambda p: int(p.stem.split("-")[1]))
    if not files:
        return ["- (none yet)", ""]
    lines = ["| File | Form | Season |", "|---|---|---:|"]
    for path in files:
        d = json.loads(path.read_text(encoding="utf-8"))
        lines.append(f"| `{rel(path)}` | {d.get('form', '?')} | {d.get('season', '?')} |")
    return lines + [""]


def images_section() -> list[str]:
    """Clone-independent: the raw image files are gitignored (local only), so this reads the
    tracked manifest and data/images.csv rather than counting files on disk."""
    with (RAW / "images" / "manifest.csv").open(encoding="utf-8", newline="") as fh:
        mrows = list(csv.DictReader(fh))
    mcounts: dict[str, int] = defaultdict(int)
    coll: dict[str, int] = defaultdict(int)
    for r in mrows:
        mcounts[r["drive_folder"] or "(root)"] += 1
        coll[r["name_collision"] or "(none)"] += 1
    lines = [
        "Raw image files are **local-only** (gitignored); `manifest.csv` and `README.md` are tracked.",
        "Published copies live in `site/assets/img/`, listed in `data/images.csv` (`python ingest/images.py`).",
        "",
        "| Folder | Manifest rows |",
        "|---|---:|",
        *[f"| {k} | {v} |" for k, v in sorted(mcounts.items())],
        "",
        "Manifest `name_collision`: " + ", ".join(f"{k} {v}" for k, v in sorted(coll.items())) + ".",
    ]
    images_csv = ROOT / "data" / "images.csv"
    if images_csv.exists():
        with images_csv.open(encoding="utf-8", newline="") as fh:
            irows = list(csv.DictReader(fh))
        by_type: dict[str, int] = defaultdict(int)
        for r in irows:
            by_type[r["entity_type"]] += 1
        placeholder = sum(
            1 for r in irows if r["path"].startswith("assets/img/ui/placeholder") and r["entity_type"] != "ui"
        )
        lines.append(
            f"`data/images.csv`: {len(irows)} rows ("
            + ", ".join(f"{k} {v}" for k, v in sorted(by_type.items()))
            + f"); {placeholder} use the placeholder."
        )
    return lines + [""]


def legacy_section() -> list[str]:
    lines: list[str] = []
    cp = RAW / "legacy" / "codepen"
    lines += ["### `legacy/codepen/`", "", "| Pen | src files | dist files |", "|---|---|---|"]
    for pen in sorted(p for p in cp.iterdir() if p.is_dir()):
        src = sorted(f.name for f in (pen / "src").glob("*")) if (pen / "src").is_dir() else []
        dist = sorted(f.name for f in (pen / "dist").glob("*")) if (pen / "dist").is_dir() else []
        lines.append(f"| {pen.name} | {', '.join(src) or '—'} | {', '.join(dist) or '—'} |")
    lines += ["", "### `legacy/apps-script/`", "", "| File | Lines |", "|---|---:|"]
    for f in sorted((RAW / "legacy" / "apps-script").glob("*.gs"), key=lambda p: p.name.lower()):
        n = len(f.read_text(encoding="utf-8").splitlines())
        lines.append(f"| {f.name} | {n} |")
    return lines + [""]


def other_files() -> list[str]:
    known_dirs = {"drive", "workbook", "espn", "forms", "images", "legacy"}
    extra = sorted(rel(f) for f in RAW.iterdir() if f.is_file() and f.name not in IGNORED_NAMES) + sorted(
        rel(d) + "/" for d in RAW.iterdir() if d.is_dir() and d.name not in known_dirs
    )
    return [f"- `{e}`" for e in extra] or ["- (none)"]


# ---------------------------------------------------------------- tabs vs audit §4 (task 2)
GID_FIELDS = ["sheet", "tab", "drive_id", "gid", "gid_source", "csv", "legacy_pages"]


def _table(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return list(csv.DictReader(fh))


def _kv(path: Path) -> dict[str, str]:
    return {r[0]: r[1] for r in read_csv(path) if len(r) == 2}


def legacy_refs() -> tuple[dict[str, set[str]], set[str]]:
    """Drive IDs referenced by each legacy pen (src only), and every literal gid in the pens."""
    ids: dict[str, set[str]] = defaultdict(set)
    gids: set[str] = set()
    for f in sorted((RAW / "legacy" / "codepen").glob("*/src/*")):
        text = f.read_text(encoding="utf-8", errors="replace")
        for m in DRIVE_ID_RE.findall(text):
            ids[m].add(f.parts[-3])
        gids.update(GID_LITERAL_RE.findall(text))
    return ids, gids


def gid_rows() -> tuple[list[dict[str, str]], list[str]]:
    """Map every Drive tab (audit §4 + index GID columns) to its exported CSV.

    Returns (rows, problems). A problem is an expected tab with no CSV, a CSV with no mapping,
    or a sheet ID / gid the legacy pages use that maps to nothing.
    """
    drive = RAW / "drive"
    rows: list[dict[str, str]] = []
    problems: list[str] = []
    pens, legacy_gids = legacy_refs()

    def add(sheet: str, tab: str, drive_id: str, gid: str, source: str, path: Path) -> None:
        rows.append(
            {
                "sheet": sheet,
                "tab": tab,
                "drive_id": drive_id,
                "gid": gid,
                "gid_source": source,
                "csv": rel(path) if path.exists() else "",
                "legacy_pages": " ".join(sorted(pens.get(drive_id, ()))),
            }
        )
        if not path.exists():
            problems.append(f"{sheet} / {tab} (gid {gid or '?'}): no CSV at `{rel(path)}`")

    # Index sheets: tabs and gids straight from the audit.
    for sheet, (drive_id, tabs) in AUDIT_INDEXES.items():
        for tab, gid in tabs.items():
            if gid is None:  # every None in AUDIT_INDEXES is a tab the pages fetch with no gid
                gid, src = "0", "gviz default (legacy pages call this sheet without a gid)"
            else:
                src = "audit §4"
            add(sheet, tab, drive_id, gid, src, drive / "indexes" / f"{sheet} - {tab}.csv")

    # Seasons: Season_Index gives ID, Scoring GID, Standings GID per year.
    for r in _table(drive / "indexes" / "DATA_Season_Index - Index.csv"):
        sheet = f"DATA_{r['Year']}"
        add(sheet, "Scoring", r["ID"], r["Scoring GID"], "Season_Index", drive / "seasons" / f"{sheet} - Scoring.csv")
        add(
            sheet,
            "Standings",
            r["ID"],
            r["Standings GID"],
            "Season_Index",
            drive / "seasons" / f"{sheet} - Standings.csv",
        )

    # Teams and sample players: link each exported file to its index row via the Stats tab's `name`.
    def by_stats_name(folder: str, index_csv: str, name_col: str) -> None:
        index = {r[name_col]: r for r in _table(drive / "indexes" / index_csv)}
        for stats in sorted((drive / folder).glob("* - Stats.csv")):
            sheet = split_sheet_tab(stats.stem)[0]
            name = _kv(stats).get("name", "")
            r = index.get(name)
            if r is None:
                problems.append(f"`{rel(stats)}`: Stats name {name!r} not found in {index_csv}")
                continue
            src = index_csv.split(" - ")[0].removeprefix("DATA_")
            add(sheet, "Scoring", r["ID"], r["Scoring GID"], src, drive / folder / f"{sheet} - Scoring.csv")
            add(sheet, "Stats", r["ID"], r["Stats GID"], src, stats)

    by_stats_name("teams", "DATA_Team_Index - Index.csv", "Name")
    by_stats_name("players-sample", "DATA_Player_Index - Index.csv", "Name")

    # Owners: one key/value tab, no GID column in Owners_Index; file name = owner name.
    for r in _table(drive / "indexes" / "DATA_Owners_Index - Index.csv"):
        add(
            f"Data_{r['name']}",
            "Stats",
            r["id"],
            "0",
            "gviz default (single tab; legacy pages call it without a gid)",
            drive / "owners" / f"Data_{r['name']} - Stats.csv",
        )

    # Every exported CSV must be mapped.
    mapped = {r["csv"] for r in rows}
    for f in sorted(drive.rglob("*.csv")):
        if rel(f) not in mapped:
            problems.append(f"`{rel(f)}`: exported but not mapped to any audit tab")

    # Every sheet ID and literal gid the legacy pages use must resolve. Per-player sheets are
    # referenced indirectly (Player_Index ID column), so only literal IDs are checked here.
    known_ids = {r["drive_id"] for r in rows}
    for drive_id, used_in in sorted(pens.items()):
        if drive_id not in known_ids:
            problems.append(f"legacy pages {', '.join(sorted(used_in))} use sheet `{drive_id}`, not in the map")
    known_gids = {r["gid"] for r in rows}
    for g in sorted(legacy_gids - known_gids - {"0"}):
        problems.append(f"legacy pages use gid {g}, not in the map")

    rows.sort(key=lambda r: (r["csv"] == "", r["csv"], r["sheet"], r["tab"]))
    return rows, problems


def gid_csv_text(rows: list[dict[str, str]]) -> str:
    import io

    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=GID_FIELDS, lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
    return buf.getvalue()


def tabs_section(rows: list[dict[str, str]], problems: list[str]) -> list[str]:
    n_players = len(_table(RAW / "drive" / "indexes" / "DATA_Player_Index - Index.csv"))
    n_sample = len(list((RAW / "drive" / "players-sample").glob("* - Stats.csv")))
    by_source: dict[str, int] = defaultdict(int)
    for r in rows:
        by_source[r["gid_source"]] += 1
    lines = [
        "Every tab named in `docs/data-audit.md` §4, mapped gid → tab → CSV in `gid_map.csv` (generated).",
        "gviz gids don't survive the CSV export, so gids come from the audit, from the GID columns of",
        "Season_Index / Team_Index / Player_Index, or from gviz's default gid 0 where the legacy pages call a",
        "sheet without a gid. Team and sample-player files are linked to their index row by the Stats tab's",
        "`name` key; owner files by file name.",
        "",
        f"- Tabs mapped: {len(rows)} ({sum(1 for r in rows if r['csv'])} with an exported CSV).",
        *[f"- gid source `{k}`: {v}" for k, v in sorted(by_source.items())],
        f"- Per-player sheets: {n_players} in Player_Index; only the {n_sample} in `players-sample/` were exported"
        " (by design; golden tests only).",
        "- `DATA_Gridiron Report`: optional (Phase 7), not exported.",
        "",
        "Problems:",
        "",
        *([f"- {p}" for p in problems] or ["- None."]),
        "",
    ]
    return lines


# ---------------------------------------------------------------- main
def render() -> dict[Path, str]:
    drive_lines, missing = drive_section()
    tab_rows, tab_problems = gid_rows()
    for p in EXPECTED_OTHER:
        if not (RAW / p).exists():
            missing.append(f"`{p}`")
    out = [
        "# data/raw manifest",
        "",
        "*Generated by `python ingest/raw_manifest.py` — do not hand-edit; re-run after changing `data/raw/`.*",
        "",
        "Inventory of the read-only raw exports (Phase 0). Drive sheets are exported as one CSV per tab",
        '(`<sheet> - <tab>.csv`). "Data rows" excludes the header for tables; for key/value tabs it is the',
        'number of keys. "Years" is the season range found in the data (Year columns, `<year> Points`',
        "headers, `s<year>` ownership tokens, or the file name for `DATA_<year>`).",
        "",
        "## Missing vs `docs/PLAN.md` Phase 0",
        "",
        *([f"- {m}" for m in missing] or ["- Nothing missing."]),
        "- Optional, not expected yet: `DATA_Gridiron Report` (Phase 7).",
        "",
        "## Tabs vs `docs/data-audit.md` §4",
        "",
        *tabs_section(tab_rows, tab_problems),
        "## Drive exports",
        "",
        *drive_lines,
        "## Weekly workbook",
        "",
        *workbook_section(),
        "## ESPN",
        "",
        "Personal member fields were stripped before commit (see `REDACTIONS.md`).",
        "",
        *espn_section(),
        "## Issue forms",
        "",
        "Saved by `python -m ingest.forms take` (Phase 5c), one file per issue; what each was used for is in",
        "`docs/reconciliation/forms.md`.",
        "",
        *forms_section(),
        "## Images",
        "",
        *images_section(),
        "## Legacy front end and Apps Script (reference only)",
        "",
        *legacy_section(),
        "## Other files in `data/raw/`",
        "",
        *other_files(),
        "",
    ]
    return {OUT: "\n".join(out), GID_MAP: gid_csv_text(tab_rows)}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true", help="fail if MANIFEST.md or gid_map.csv is out of date")
    args = ap.parse_args()
    outputs = render()
    if args.check:
        stale = [p for p, text in outputs.items() if (p.read_text(encoding="utf-8") if p.exists() else "") != text]
        for p in stale:
            print(f"{rel(p)} is stale; run: python ingest/raw_manifest.py", file=sys.stderr)
        if not stale:
            print(", ".join(rel(p) for p in outputs) + " up to date")
        return 1 if stale else 0
    for p, text in outputs.items():
        p.write_text(text, encoding="utf-8", newline="\n")
        print(f"wrote {rel(p)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
