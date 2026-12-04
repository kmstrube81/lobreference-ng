"""Read team blocks from `Weekly Scoring All Seasons.xlsx` (layout: docs/data-audit.md §2).

Phase 2a uses this only to reconcile Drive totals against the workbook; Phase 2c extends it into the 2025 importer.
Totals are always recomputed from player rows; the sheet's SUM / `Total` cells are never read (decisions §5 rule 1).

Block layout (per sheet = season):
  `TEAM: <name>` header cell; the next row is `Pos/Week | 1 | 2 | … | N | TOTAL POINTS ACTIVE`.
  Sections QUARTERBACK, RUNNING BACK, WIDE RECEIVER, TIGHT END, DEF/SP, KICKER, each a header row, then player rows
  (label + weekly active points), then a row with an empty label (the `Total` row, label missing in some years).
  The block ends after the KICKER section.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import openpyxl

from ingest.common import RAW

WORKBOOK = RAW / "workbook" / "Weekly Scoring All Seasons.xlsx"
SECTIONS = ("QUARTERBACK", "RUNNING BACK", "WIDE RECEIVER", "TIGHT END", "DEF/SP", "KICKER")


@dataclass
class TeamBlock:
    season: int
    header: str  # team name as written after "TEAM:"
    cell: str  # e.g. "A1"
    # (section, player label, week) -> points
    points: dict[tuple[str, str, int], int | float] = field(default_factory=dict)
    # same key -> cell holding the value ("C45"), for starts.source_ref; the first cell if a label repeats
    cells: dict[tuple[str, str, int], str] = field(default_factory=dict)
    problems: list[str] = field(default_factory=list)

    def week_total(self, week: int) -> int | float:
        return sum(v for (_, _, w), v in self.points.items() if w == week)

    def total(self) -> int | float:
        return sum(self.points.values())


def _col_letter(i: int) -> str:
    s = ""
    i += 1
    while i:
        i, r = divmod(i - 1, 26)
        s = chr(65 + r) + s
    return s


def read_blocks(season: int, path: Path = WORKBOOK, wb=None) -> list[TeamBlock]:
    wb = wb or openpyxl.load_workbook(path, read_only=True, data_only=True)
    grid = [list(r) for r in wb[str(season)].iter_rows(values_only=True)]
    blocks: list[TeamBlock] = []
    for r, row in enumerate(grid):
        for c, v in enumerate(row):
            if isinstance(v, str) and v.strip().upper().startswith("TEAM:"):
                blocks.append(_read_block(grid, r, c, season, v.split(":", 1)[1].strip()))
    return blocks


def _cell(grid: list[list], r: int, c: int):
    return grid[r][c] if r < len(grid) and c < len(grid[r]) else None


def _read_block(grid: list[list], r0: int, c0: int, season: int, header: str) -> TeamBlock:
    block = TeamBlock(season, header, f"{_col_letter(c0)}{r0 + 1}")
    # Week columns come from the Pos/Week row (handles 2011's one-column shift and 13-week season).
    # Contiguous run right after the Pos/Week label; stop at the first non-week cell (TOTAL POINTS ACTIVE) so the
    # neighbouring block's week numbers (2011: right block starts at column S) are never picked up.
    weeks = {}
    c = c0 + 1
    while True:
        v = _cell(grid, r0 + 1, c)
        if not (isinstance(v, (int, float)) and float(v).is_integer() and v == len(weeks) + 1):
            break
        weeks[c] = int(v)
        c += 1
    if not weeks:
        block.problems.append(f"{block.cell}: no Pos/Week row")
        return block
    section = None
    r = r0 + 2
    while r < len(grid):
        label = _cell(grid, r, c0)
        text = label.strip() if isinstance(label, str) else label
        if isinstance(text, str) and text.upper().startswith("TEAM:"):
            break
        if isinstance(text, str) and text.upper() in SECTIONS:
            section = text.upper()
        elif section and text not in (None, ""):
            for c, week in weeks.items():
                v = _cell(grid, r, c)
                if v is None or v == "":
                    continue
                if isinstance(v, (int, float)):
                    key = (section, str(text), week)
                    if key in block.points:
                        block.problems.append(f"row {r + 1}: {text} appears twice in {section}; points added")
                    block.points[key] = block.points.get(key, 0) + v
                    block.cells.setdefault(key, f"{_col_letter(c)}{r + 1}")
                else:
                    block.problems.append(f"{_col_letter(c)}{r + 1}: non-numeric {v!r} for {text} wk {week}")
        elif section:  # empty label = end of section (its Total row)
            if section == "KICKER":
                break
            section = None
        r += 1
    return block
