"""Helpers shared by the importers: slugs, name normalisation, reading raw CSVs, writing master CSVs."""

from __future__ import annotations

import csv
import re
import unicodedata
from pathlib import Path

from ingest.schema import TABLES

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
RAW = DATA / "raw"
REPORTS = ROOT / "reports"
LIST_SEP = " | "


def slug(text: str) -> str:
    """ASCII, lower-case, hyphen-separated: "Aaron's 499" -> "aaron-s-499"."""
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def norm(text: str) -> str:
    """Comparison key that ignores case, spacing and punctuation: "Highland, KS" == "HIGHLAND KS"."""
    return re.sub(r"[^a-z0-9]", "", (text or "").casefold())


def read_table(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return list(csv.DictReader(fh))


def read_kv(path: Path) -> dict[str, str]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return {r[0]: r[1] for r in csv.reader(fh) if len(r) == 2}


def _sort_key(row: dict, pk: tuple[str, ...]) -> tuple:
    # Same order validate.py enforces (S5): empty first, ints numerically, text as plain strings.
    return tuple((row[c] is not None and row[c] != "", row[c] if row[c] not in (None, "") else 0) for c in pk)


def write_table(name: str, rows: list[dict], data_dir: Path = DATA) -> Path:
    """Write a master CSV with the schema's header, sorted by primary key. Lists are joined with ' | '."""
    table = TABLES[name]
    path = data_dir / f"{name}.csv"
    rows = sorted(rows, key=lambda r: _sort_key(r, table.pk))
    with path.open("w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(table.columns)
        for r in rows:
            out = []
            for c in table.columns:
                v = r.get(c)
                if isinstance(v, list):
                    v = LIST_SEP.join(v)
                out.append("" if v is None else v)
            w.writerow(out)
    return path
