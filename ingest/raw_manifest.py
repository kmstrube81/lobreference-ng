"""Generate data/raw/MANIFEST.md: an inventory of every raw export.

Phase 0, task 1. Stdlib only (the workbook is inspected through its zip/XML parts,
which is enough for sheet names and used ranges). Deterministic output: re-running on
unchanged inputs produces an identical file.

Usage:  python ingest/raw_manifest.py            # writes data/raw/MANIFEST.md
        python ingest/raw_manifest.py --check    # exit 1 if MANIFEST.md is stale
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

YEAR_RE = re.compile(r"\b(20[1-3]\d)\b")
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
IGNORED_NAMES = {"desktop.ini", "MANIFEST.md"}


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


def images_section() -> list[str]:
    root = RAW / "images"
    counts: dict[str, int] = defaultdict(int)
    not_images = IGNORED_NAMES | {"manifest.csv", "README.md"}
    for f in root.rglob("*"):
        if f.is_file() and f.name not in not_images:
            counts["(root)" if f.parent == root else f.parent.relative_to(root).as_posix()] += 1
    with (root / "manifest.csv").open(encoding="utf-8", newline="") as fh:
        mrows = list(csv.DictReader(fh))
    mcounts: dict[str, int] = defaultdict(int)
    coll: dict[str, int] = defaultdict(int)
    for r in mrows:
        mcounts[r["drive_folder"] or "(root)"] += 1
        coll[r["name_collision"] or "(none)"] += 1
    lines = [
        "| Folder | Local files | Manifest rows |",
        "|---|---:|---:|",
    ]
    for k in sorted(set(counts) | set(mcounts)):
        lines.append(f"| {k} | {counts.get(k, 0)} | {mcounts.get(k, 0)} |")
    lines += [
        "",
        "Manifest `name_collision`: " + ", ".join(f"{k} {v}" for k, v in sorted(coll.items())) + ".",
        "Per-file matching and the `missing_images` / `unused_images` reports are Phase 0 task 3.",
        "",
    ]
    return lines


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
    known_dirs = {"drive", "workbook", "espn", "images", "legacy"}
    extra = sorted(rel(f) for f in RAW.iterdir() if f.is_file() and f.name not in IGNORED_NAMES) + sorted(
        rel(d) + "/" for d in RAW.iterdir() if d.is_dir() and d.name not in known_dirs
    )
    return [f"- `{e}`" for e in extra] or ["- (none)"]


# ---------------------------------------------------------------- main
def render() -> str:
    drive_lines, missing = drive_section()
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
    return "\n".join(out)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true", help="fail if MANIFEST.md is out of date")
    args = ap.parse_args()
    text = render()
    if args.check:
        current = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if current != text:
            print(f"{rel(OUT)} is stale; run: python ingest/raw_manifest.py", file=sys.stderr)
            return 1
        print(f"{rel(OUT)} is up to date")
        return 0
    OUT.write_text(text, encoding="utf-8", newline="\n")
    print(f"wrote {rel(OUT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
