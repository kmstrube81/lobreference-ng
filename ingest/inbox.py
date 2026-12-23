"""Phase 5b: files uploaded to inbox/ -> data/raw/, then the same rebuild + PR as the weekly ingest.

Run by .github/workflows/inbox.yml when a push adds a file under inbox/ (GitHub web upload: Add file > Upload files):

  python -m ingest.inbox            # check the file in inbox/, move it into data/raw/, write reports/weekly/fetch.json

An empty inbox (e.g. the push that merges an inbox PR and so deletes the upload) is a no-op: it says so and, on
GitHub Actions, sets the step output `taken=false` so the workflow stops there.

Taken today:
- the Weekly Scoring workbook (any .xlsx name): it replaces data/raw/workbook/Weekly Scoring All Seasons.xlsx.
  It must open, and hold a sheet for every season from 2011 to its newest one (the layout the importers read,
  docs/data-audit.md §2); otherwise nothing is moved and the run fails with the reason. Owners' real names are
  replaced with their pseudonyms on the way in (ingest/owner_names.py, Kasey 2026-12-23): only that copy is committed.
Anything else stops the run. ESPN JSON is not taken here: a browser export carries the members' names, and a file
uploaded to this public repo stays in its history (CLAUDE.md "Public repo"); ESPN data comes from the ingest workflow.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

from ingest import owner_names
from ingest.common import ROOT
from ingest.weekly import FETCH_LOG
from ingest.workbook import WORKBOOK

INBOX = ROOT / "inbox"
IGNORED = {"README.md", ".gitkeep"}
FIRST_SEASON = 2011


class InboxError(RuntimeError):
    pass


def uploads(inbox: Path = INBOX) -> list[Path]:
    return sorted(p for p in inbox.rglob("*") if p.is_file() and p.name not in IGNORED)


def check_workbook(path: Path) -> int:
    """The newest season in a Weekly Scoring workbook, or InboxError if it isn't one."""
    import openpyxl

    try:
        wb = openpyxl.load_workbook(path, read_only=True)
    except Exception as e:  # openpyxl raises several types for a bad file
        raise InboxError(f"{path.name}: not a readable .xlsx ({e})") from e
    try:
        seasons = {int(n) for n in wb.sheetnames if n.isdigit()}
    finally:
        wb.close()
    if not seasons:
        raise InboxError(f"{path.name}: no season sheets (2011, 2012, …): not the Weekly Scoring workbook")
    missing = sorted(set(range(FIRST_SEASON, max(seasons) + 1)) - seasons)
    if missing:
        raise InboxError(f"{path.name}: season sheets missing: {missing}")
    return max(seasons)


def process(inbox: Path = INBOX, workbook: Path = WORKBOOK) -> dict | None:
    files = uploads(inbox)
    if not files:
        return None
    if len(files) > 1:
        raise InboxError(f"upload one file at a time; inbox/ has {[p.name for p in files]}")
    path = files[0]
    if path.suffix.lower() != ".xlsx":
        raise InboxError(f"{path.name}: the inbox takes the Weekly Scoring workbook (.xlsx) only")
    season = check_workbook(path)
    workbook.parent.mkdir(parents=True, exist_ok=True)
    try:
        owner_names.strip(path, workbook)  # the upload itself is never committed, only this rewritten copy
    except owner_names.OwnerNameError as e:
        raise InboxError(f"{path.name}: {e}") from e
    path.unlink()
    return {
        "season": season,
        "weeks": [],
        "draft": False,
        "note": "",
        "source": f"inbox upload `{path.name}`",
        "file": path.name,
    }


def main(argv: list[str] | None = None) -> int:
    try:
        log = process()
    except InboxError as e:
        print(f"inbox: {e}", file=sys.stderr)
        return 1
    if (out := os.environ.get("GITHUB_OUTPUT")) is not None:
        with open(out, "a", encoding="utf-8") as fh:
            fh.write(f"taken={'true' if log else 'false'}\n")
    if log is None:
        print("inbox: no uploaded file; nothing to do")
        return 0
    FETCH_LOG.parent.mkdir(parents=True, exist_ok=True)
    FETCH_LOG.write_text(json.dumps(log), encoding="utf-8")
    print(f"inbox: {log['source']} -> {WORKBOOK.relative_to(ROOT)} (newest season {log['season']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
