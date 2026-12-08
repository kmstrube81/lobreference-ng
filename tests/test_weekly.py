"""Phase 5a weekly ingest: what gets fetched, and the PR summary (saved ESPN JSON only; no network)."""

from __future__ import annotations

import copy
import csv
import datetime as dt
import json
import shutil

from ingest import recent_seasons, weekly
from ingest.common import DATA, RAW, read_table


def season(year: int) -> dict:
    return json.loads((RAW / "espn" / str(year) / "season.json").read_text(encoding="utf-8"))


def test_season_runs_draft_to_january():
    assert weekly.season_for(dt.date(2026, 9, 8)) == 2026  # draft, the day after Labor Day
    assert weekly.season_for(dt.date(2026, 12, 5)) == 2026
    assert weekly.season_for(dt.date(2027, 1, 12)) == 2026  # week 18
    assert weekly.season_for(dt.date(2027, 7, 1)) == 2027


def test_final_weeks_stop_at_the_first_undecided_week():
    # 2026 as saved on 2026-12-05, during week 13: weeks 1-12 final. Rebuilt from the saved file (which the weekly
    # ingest keeps updating) by marking weeks 13+ undecided.
    data = copy.deepcopy(season(2026))
    for m in data["schedule"]:
        if m["matchupPeriodId"] >= 13:
            m["winner"] = "UNDECIDED"
    assert weekly.final_weeks(data) == list(range(1, 13))
    assert weekly.final_weeks(season(2026))[:12] == list(range(1, 13))


def test_weeks_to_fetch_new_weeks_plus_latest_again():
    assert weekly.weeks_to_fetch(list(range(1, 13)), set(range(1, 13))) == [12]  # Friday: stat corrections
    assert weekly.weeks_to_fetch(list(range(1, 14)), set(range(1, 13))) == [13]  # Tuesday: the new week
    assert weekly.weeks_to_fetch(list(range(1, 15)), set(range(1, 12))) == [12, 13, 14]  # missed runs catch up
    assert weekly.weeks_to_fetch([], set()) == []  # before week 1 is final


def test_draft_due_once(tmp_path):
    data = season(2026)
    assert data["draftDetail"]["drafted"]
    assert weekly.draft_due(data, tmp_path)
    (tmp_path / "draft.json").write_text("{}", encoding="utf-8")
    assert not weekly.draft_due(data, tmp_path)
    undrafted = copy.deepcopy(data)
    undrafted["draftDetail"] = {"drafted": False, "inProgress": False}
    assert not weekly.draft_due(undrafted, tmp_path / "x")


def test_new_season_joins_on_its_first_final_week(tmp_path):
    for year in (2025, 2026):
        (tmp_path / str(year)).mkdir()
        shutil.copy(RAW / "espn" / str(year) / "season.json", tmp_path / str(year))
    nxt = copy.deepcopy(season(2026))
    for m in nxt["schedule"]:
        m["winner"] = "UNDECIDED"
    (tmp_path / "2027").mkdir()
    (tmp_path / "2027" / "season.json").write_text(json.dumps(nxt), encoding="utf-8")
    assert recent_seasons.seasons(tmp_path) == {2025: "workbook", 2026: "espn"}
    nxt["schedule"][0]["winner"] = "HOME"
    (tmp_path / "2027" / "season.json").write_text(json.dumps(nxt), encoding="utf-8")
    assert recent_seasons.seasons(tmp_path)[2027] == "espn"


def test_summary_lists_new_games_corrections_and_standings(tmp_path, monkeypatch):
    for f in DATA.glob("*.csv"):
        shutil.copy(f, tmp_path)
    shutil.copy(DATA / "corrections.yaml", tmp_path)
    games = list(csv.DictReader((DATA / "games.csv").open(encoding="utf-8", newline="")))
    week12 = {g["game_id"] for g in games if g["season"] == "2026" and g["week"] == "12"}
    week11 = min(g["game_id"] for g in games if g["season"] == "2026" and g["week"] == "11")
    starts = list(csv.DictReader((DATA / "starts.csv").open(encoding="utf-8", newline="")))

    def write(name, rows):
        with (tmp_path / name).open("w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=list(rows[0]), lineterminator="\n")
            w.writeheader()
            w.writerows(rows)

    write("games.csv", [g for g in games if g["game_id"] not in week12])
    for s in starts:
        if s["game_id"] == week11 and s["slot"] == "K" and s["side"] == "home":
            s["points"] = str(int(s["points"]) - 2)
    write("starts.csv", [s for s in starts if s["game_id"] not in week12])
    monkeypatch.setattr(weekly, "FETCH_LOG", tmp_path / "fetch.json")
    (tmp_path / "fetch.json").write_text('{"season": 2026, "weeks": [12], "draft": false, "note": ""}')

    text = weekly.summary(tmp_path, 2026, None)
    assert "### Games added (4)" in text
    assert "### Starts changed (1," in text
    assert "### 2026 standings" in text
    assert "Existing results changed" not in text


def test_summary_lists_trades_award_votes_and_reconciliation(tmp_path, monkeypatch):
    for f in DATA.glob("*.csv"):
        shutil.copy(f, tmp_path)
    shutil.copy(DATA / "corrections.yaml", tmp_path)
    shutil.copytree(weekly.RECON, tmp_path / "recon")

    def drop(name, keep):
        rows = list(csv.DictReader((DATA / name).open(encoding="utf-8", newline="")))
        with (tmp_path / name).open("w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=list(rows[0]), lineterminator="\n")
            w.writeheader()
            w.writerows(r for r in rows if keep(r))

    drop("award_votes.csv", lambda r: r["season"] != "2025")
    in_season = [r for r in read_table(DATA / "transactions.csv") if r["season"] == "2026" and int(r["week"]) > 0]
    drop("transactions.csv", lambda r: not (r["season"] == "2026" and int(r["week"]) > 0))
    recon = tmp_path / "recon" / "workbook-vs-espn.md"
    recon.write_text(recon.read_text(encoding="utf-8") + "- a difference that went away\n", encoding="utf-8")
    monkeypatch.setattr(weekly, "FETCH_LOG", tmp_path / "fetch.json")
    (tmp_path / "fetch.json").write_text('{"season": 2026, "source": "inbox upload `x.xlsx`", "file": "x.xlsx"}')

    text = weekly.summary(tmp_path, 2026, None)
    assert text.startswith("From the inbox upload `x.xlsx`")
    assert "### award_votes: 60 added, 0 removed" in text
    assert "- 2025 MVP: Christian McCaffrey 18" in text
    assert f"### transactions: {len(in_season)} added, 0 removed" in text  # 3 through week 12; more as they come
    assert "- 2026 wk 12: BR (tee-higgins, travis-etienne-jr) → NH (cam-skattebo, rashee-rice)" in text
    assert "`workbook-vs-espn.md` (1 lines changed)" in text and "-- a difference that went away" in text


def test_hold_reasons_only_new_games_is_clean(tmp_path, monkeypatch):
    for f in DATA.glob("*.csv"):
        shutil.copy(f, tmp_path)
    monkeypatch.setattr(weekly, "REPORTS", tmp_path / "reports")  # no needs_alias.csv
    games = list(csv.DictReader((DATA / "games.csv").open(encoding="utf-8", newline="")))
    week12 = {g["game_id"] for g in games if g["season"] == "2026" and g["week"] == "12"}
    starts = list(csv.DictReader((DATA / "starts.csv").open(encoding="utf-8", newline="")))

    def write(name, rows):
        with (tmp_path / name).open("w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=list(rows[0]), lineterminator="\n")
            w.writeheader()
            w.writerows(rows)

    write("games.csv", [g for g in games if g["game_id"] not in week12])
    kept = [s for s in starts if s["game_id"] not in week12]
    write("starts.csv", kept)
    assert weekly.hold_reasons(tmp_path) == []  # a normal Tuesday: auto-merge

    kept[0] = {**kept[0], "points": str(int(kept[0]["points"]) + 1)}
    write("starts.csv", kept)
    shutil.copy(DATA / "transactions.csv", tmp_path / "transactions.csv")
    rows = list(csv.DictReader((DATA / "transactions.csv").open(encoding="utf-8", newline="")))
    write("transactions.csv", rows[:-1])
    assert weekly.hold_reasons(tmp_path) == [
        "player points changed in a game already published (e.g. an ESPN stat correction)",
        "transactions changed (e.g. a new draft or trade)",
    ]
