"""Phase 5b inbox upload: which files are taken, and the workbook check (no network, no git)."""

from __future__ import annotations

import json
import shutil

import openpyxl
import pytest

from ingest import inbox, workbook_playoffs
from ingest.workbook import WORKBOOK


def test_empty_inbox_is_a_no_op(tmp_path):
    (tmp_path / "README.md").write_text("x", encoding="utf-8")
    assert inbox.process(tmp_path, tmp_path / "wb.xlsx") is None


def test_workbook_moves_into_raw(tmp_path):
    box, dest = tmp_path / "inbox", tmp_path / "raw" / "wb.xlsx"
    box.mkdir()
    shutil.copy(WORKBOOK, box / "LOB scoring.xlsx")
    log = inbox.process(box, dest)
    assert log["season"] == 2026 and log["file"] == "LOB scoring.xlsx"
    assert dest.read_bytes() == WORKBOOK.read_bytes()
    assert inbox.uploads(box) == []
    json.dumps(log)


@pytest.mark.parametrize("name", ["season.json", "notes.txt"])
def test_other_files_are_refused(tmp_path, name):
    (tmp_path / name).write_text("{}", encoding="utf-8")
    with pytest.raises(inbox.InboxError, match="workbook"):
        inbox.process(tmp_path, tmp_path / "wb.xlsx")
    assert (tmp_path / name).exists()


def test_one_file_at_a_time(tmp_path):
    for n in ("a.xlsx", "b.xlsx"):
        (tmp_path / n).write_bytes(b"x")
    with pytest.raises(inbox.InboxError, match="one file at a time"):
        inbox.process(tmp_path, tmp_path / "wb.xlsx")


def test_not_the_workbook(tmp_path):
    (tmp_path / "junk.xlsx").write_bytes(b"not a zip")
    with pytest.raises(inbox.InboxError, match="not a readable"):
        inbox.check_workbook(tmp_path / "junk.xlsx")
    wb = openpyxl.Workbook()
    wb.active.title = "Budget"
    wb.save(tmp_path / "other.xlsx")
    with pytest.raises(inbox.InboxError, match="no season sheets"):
        inbox.check_workbook(tmp_path / "other.xlsx")
    for year in (2026, 2024):
        wb.create_sheet(str(year))
    wb.save(tmp_path / "gaps.xlsx")
    with pytest.raises(inbox.InboxError, match=r"missing: \[2011"):
        inbox.check_workbook(tmp_path / "gaps.xlsx")


def test_exhibition_panels_follow_the_sheet():
    notes = []
    panels = workbook_playoffs.PlayoffPanels.__new__(workbook_playoffs.PlayoffPanels)
    panels.note = notes.append
    panels.panels = workbook_playoffs.Panels([], [], [])
    assert panels.parts(2024) == ("playoffs", "exhibitions")
    assert panels.parts(2025) == ("exhibitions",)
    assert panels.parts(2099) == ()  # no sheet (a season whose sheet has no panels yet gets the same)
    assert notes == ["2099: no Pro Bowl / Futures Game panels in the workbook yet"]
