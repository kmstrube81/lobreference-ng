"""ingest/schema.py must list exactly the tables and columns that docs/schema.md documents."""

import re
from pathlib import Path

from ingest.schema import TABLES

DOC = Path(__file__).resolve().parents[1] / "docs" / "schema.md"


def doc_tables() -> dict[str, list[str]]:
    tables: dict[str, list[str]] = {}
    current = None
    for line in DOC.read_text(encoding="utf-8").splitlines():
        if m := re.match(r"^## (\w+)", line):
            # Table sections are lower-case (`## games`); prose sections are capitalised (`## Conventions`).
            current = m.group(1) if m.group(1).islower() else None
            continue
        if current and (m := re.match(r"^\| `(\w+)` \|", line)):
            tables.setdefault(current, []).append(m.group(1))
    return tables


def test_doc_and_code_agree():
    assert doc_tables() == {name: t.columns for name, t in TABLES.items()}
