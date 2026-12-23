"""Owners' real names out of the Weekly Scoring workbook before it is committed (Kasey, 2026-12-23).

The repo is public and the site only shows owners by their pseudonyms (owners.name: "Mr. Beaters", ...). The
workbook's Owner of the Year panels, award summaries and All-Pro title carry the owners' real names, so every upload
(ingest/inbox.py) is rewritten before it is moved into data/raw/workbook/:

- a full name in an Owner of the Year panel row with a team becomes that team's owner pseudonym for the season
  (owner_tenure at week 14), and the same full name is replaced everywhere else in the workbook;
- a panel row with only a first name and no team ("Will" in 2025) is matched by first name to the full names above
  (unique matches only) and that cell's whole text is replaced;
- the file's author fields (docProps) are cleared.

No real name is written in this repo: the names come from the upload itself. Afterwards no family name from those full
names may remain, except in the league's public names (Kasey, 2026-12-23: the "League of Beckers", the "Becker Bowl",
the "Becker Beaters" are fine; members' names are not); a leftover stops the upload, and the message gives only
where it is, never the text, since GitHub Actions logs are public.

  python -m ingest.owner_names FILE [OUT]   # rewrite FILE in place, or write the cleaned copy to OUT
  clean-workbook.cmd (repo root, Windows): drag a workbook onto it -> "<name> (clean).xlsx" next to it
"""

from __future__ import annotations

import html
import re
import sys
import zipfile
from pathlib import Path

from ingest.common import DATA, read_table

# The league's public names: the League of Beckers, the Becker Bowl, the (USA) Becker Beaters.
KEEP = re.compile(r"(?i)\bLeague of (\w+?)s\b|\b(\w+) (?:Bowl|Beaters)\b")


class OwnerNameError(RuntimeError):
    pass


def _panels(path: Path):
    import openpyxl

    from ingest import workbook_awards as wa

    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    tables = {t: read_table(DATA / f"{t}.csv") for t in ("players", "owners", "owner_tenure")}
    for row in tables["owner_tenure"]:
        for k in ("start_season", "start_week", "end_season", "end_week"):
            row[k] = int(row[k]) if row[k] not in (None, "") else None
    return wa, wb, wa.Panels(tables["players"], tables["owners"], tables["owner_tenure"], wb)


def name_map(path: Path) -> tuple[dict[str, str], dict[str, str]]:
    """(full name -> pseudonym, first-name-only panel text -> pseudonym), from the Owner of the Year panels."""
    wa, wb, panels = _panels(path)
    full: dict[str, str] = {}
    bare: set[str] = set()
    try:
        for sheet in (n for n in wb.sheetnames if n.isdigit()):
            season = int(sheet)
            r0 = panels.titles(season).get("OOTY")
            if r0 is None:
                continue
            blank, r = 0, r0 + 1
            while blank < 2:
                name = wa._text(panels.cell(season, r, wa.NAME_COL))
                r += 1
                if not name:
                    blank += 1
                    continue
                if name in wa.TITLES:
                    break
                blank = 0
                team = wa._text(panels.cell(season, r - 1, wa.TEAM_COL))
                team = wa.TEAM_ALIASES.get(team, team)
                if name in panels.owner_name.values():
                    continue  # already a pseudonym
                if not team:
                    bare.add(name)
                    continue
                pseudonym = panels.owner_name[panels.owner(team, season, f"{season} OOTY row {r}")]
                if " " in name:
                    if full.setdefault(name, pseudonym) != pseudonym:
                        raise OwnerNameError(f"{season} OOTY row {r}: one name, two owners")
    finally:
        wb.close()
    by_first: dict[str, set[str]] = {}
    for name, pseudonym in full.items():
        by_first.setdefault(name.split()[0], set()).add(pseudonym)
    first = {b: next(iter(by_first[b])) for b in bare if " " not in b and len(by_first.get(b, ())) == 1}
    return full, first


def _rewrite_text(xml: str, full: dict[str, str], first: dict[str, str]) -> str:
    def text(m: re.Match) -> str:
        t = html.unescape(m.group(2))
        if t.strip() in first:
            t = first[t.strip()]
        for name in sorted(full, key=len, reverse=True):
            t = re.sub(re.escape(name), full[name], t, flags=re.I)
        return m.group(1) + html.escape(t, quote=False) + m.group(3)

    return re.sub(r"(<(?:\w+:)?t(?:\s[^>]*)?>)(.*?)(</(?:\w+:)?t>)", text, xml, flags=re.S)


def _clear_authors(xml: str) -> str:
    return re.sub(r"(<(dc:creator|cp:lastModifiedBy)>)[^<]*(</\2>)", r"\1\3", xml)


def leftovers(path: Path, surnames: set[str]) -> list[str]:
    """Parts of the .xlsx that still mention one of the family names outside the public team/trophy names."""
    found = []
    low = {s.lower() for s in surnames}
    with zipfile.ZipFile(path) as z:
        for n in z.namelist():
            if not n.endswith(".xml"):
                continue
            t = html.unescape(z.read(n).decode("utf-8", "ignore"))
            t = KEEP.sub(lambda m: "" if (m.group(1) or m.group(2)).lower() in low else m.group(0), t)
            hits = sum(len(re.findall(rf"(?i)\b{re.escape(s)}s?\b", t)) for s in surnames)
            if hits:
                found.append(f"{n} ({hits})")
    return found


def strip(path: Path, out: Path | None = None) -> int:
    """Rewrite the workbook at `path` (to `out`, default in place); returns how many names were known."""
    full, first = name_map(path)
    surnames = {n.split()[-1] for n in full}
    out = out or path
    tmp = out.with_suffix(".tmp")
    with zipfile.ZipFile(path) as src, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as dst:
        for info in src.infolist():
            data = src.read(info.filename)
            if info.filename.endswith(".xml"):
                xml = data.decode("utf-8")
                xml = _clear_authors(xml) if info.filename.startswith("docProps/") else xml
                xml = _rewrite_text(xml, full, first)
                data = xml.encode("utf-8")
            dst.writestr(info, data)
    if bad := leftovers(tmp, surnames):
        tmp.unlink()
        raise OwnerNameError(f"an owner's family name is still in {', '.join(bad)}: fix the workbook and upload again")
    tmp.replace(out)
    return len(full) + len(first)


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if len(args) not in (1, 2):
        print("usage: python -m ingest.owner_names FILE [OUT]", file=sys.stderr)
        return 2
    src, out = Path(args[0]), Path(args[-1])
    try:
        n = strip(src, out)
    except (OwnerNameError, OSError, zipfile.BadZipFile) as e:
        print(f"owner_names: {e}", file=sys.stderr)
        return 1
    print(f"owner_names: {n} owner names replaced with their pseudonyms -> {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
