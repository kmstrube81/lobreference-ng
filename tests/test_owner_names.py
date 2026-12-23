"""ingest/owner_names.py: owners' real names out of an uploaded workbook (Kasey, 2026-12-23). Made-up names only."""

import zipfile

import openpyxl
import pytest

from ingest import owner_names
from ingest import workbook_awards as wa
from ingest.workbook import WORKBOOK


def _workbook(path, rows, extra=()):
    """A one-season workbook (2025) with an Owner of the Year panel: rows of (name, team)."""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "2025"
    col = wa.NAME_COL + 1  # openpyxl columns are 1-based
    ws.cell(10, col, "Owner of the Year")
    ws.cell(10, wa.TEAM_COL + 1, "Team")
    for i, (name, team) in enumerate(rows):
        ws.cell(11 + i, col, name)
        if team:
            ws.cell(11 + i, wa.TEAM_COL + 1, team)
    for i, text in enumerate(extra):
        ws.cell(40 + i, col + 1, text)
    wb.properties.creator = "Jane Doe"
    wb.save(path)


def _values(path):
    ws = openpyxl.load_workbook(path, read_only=True)["2025"]
    return [v for row in ws.iter_rows(values_only=True) for v in row if isinstance(v, str)]


def test_names_become_pseudonyms(tmp_path):
    path = tmp_path / "wb.xlsx"
    rows = [("Jane Doe", "RM"), ("Jim Roe", "NH"), ("Jane", None)]
    _workbook(path, rows, extra=["The League of Does Gridiron Report All-Pro Team", "Jim Roe", "Doe Bowl II"])
    assert owner_names.strip(path) == 3  # two full names + one first name
    values = _values(path)
    assert values[:4] == ["Owner of the Year", "Team", "Mr. Marshalls", "RM"]
    assert "Mr. Hippos" in values and values.count("Mr. Marshalls") == 2  # "Jane" -> the RM owner by first name
    assert "The League of Brothers Gridiron Report All-Pro Team" in values and values.count("Mr. Hippos") == 2
    assert "Doe Bowl II" in values  # a trophy name stays
    with zipfile.ZipFile(path) as z:
        assert "Jane Doe" not in z.read("docProps/core.xml").decode()


def test_a_leftover_stops_the_upload(tmp_path):
    path = tmp_path / "wb.xlsx"
    _workbook(path, [("Jane Doe", "RM")], extra=["Ask Mrs. Doe"])
    before = path.read_bytes()
    with pytest.raises(owner_names.OwnerNameError, match=r"still in xl/\S+\.xml \(1\)") as e:
        owner_names.strip(path)
    assert "Doe" not in str(e.value)  # the message never repeats the name (public CI logs)
    assert path.read_bytes() == before


def test_committed_workbook_has_no_real_names():
    """Every Owner of the Year nominee in the committed workbook is a pseudonym (or a first name with no match)."""
    full, first = owner_names.name_map(WORKBOOK)
    assert full == {} and first == {}
