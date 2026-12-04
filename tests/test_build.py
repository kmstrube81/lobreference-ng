"""Phase 3a: CSV -> SQLite -> JSON (build/build.py), run in memory over the committed master CSVs."""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from build import build

DOC = Path(__file__).resolve().parents[1] / "docs" / "schema.md"


@pytest.fixture(scope="module")
def files() -> dict[str, object]:
    return build.Site(build.load_db()).build()


def _standing(files, year: int, code: str) -> dict:
    return next(r for r in files[f"seasons/{year}.json"]["standings"] if r["franchise_id"] == code)


def test_deterministic(files):
    again = build.Site(build.load_db()).build()
    assert list(again) == list(files)
    assert all(build.dumps(again[k]) == build.dumps(files[k]) for k in files)


def test_every_file_type_is_documented(files):
    doc = DOC.read_text(encoding="utf-8")
    patterns = {re.sub(r"[\w-]+\.json$", "{x}.json", k) if "/" in k else k for k in files}
    documented = set(re.findall(r"^\| `([^`]+)` \|", doc, re.M))
    for p in patterns:
        top = p.split("/")[0]
        assert any(d == p or (d.startswith(top + "/") and "/" in p) for d in documented), p


def test_2024_standings_without_the_semifinal(files):
    """decisions §6 2024: BB 11-3, 1,504 raw PF; NH 8-6, 1,450 raw PF."""
    bb, nh = _standing(files, 2024, "BB"), _standing(files, 2024, "NH")
    assert (bb["wins"], bb["losses"], bb["pf_raw"]) == (11, 3, 1504)
    assert (nh["wins"], nh["losses"], nh["pf_raw"]) == (8, 6, 1450)


def test_2025_records_home_team_wins_ties(files):
    got = {r["franchise_id"]: r["wins"] for r in files["seasons/2025.json"]["standings"]}
    assert got == {"RM": 9, "499": 9, "NH": 8, "CC": 8, "Arms": 7, "BB": 6, "BR": 5, "LM": 4}
    g = next(g for g in files["seasons/2025.json"]["schedule"] if g["week"] == 10 and g["home_franchise"] == "NH")
    assert (g["away_final"], g["home_final"], g["winner"]) == (110, 110, "NH")


def test_2023_matches_legacy_standings_tab(files):
    """DATA_2023 Standings: RM 9-5, pointsfor 1484 (raw), 6-3 division, 6-1 home, 3-4 away."""
    rm = _standing(files, 2023, "RM")
    assert (rm["wins"], rm["losses"], rm["pf_raw"], rm["pa_raw"]) == (9, 5, 1484, 1317)
    assert (rm["div_wins"], rm["div_losses"], rm["home_wins"], rm["home_losses"]) == (6, 3, 6, 1)
    assert (rm["pf"], rm["pf_raw"] + 7 * 3) == (1505, 1505)  # finals add the 3-point home bonus in 7 home games


def test_2011_has_no_division_record(files):
    assert all(r["div_wins"] is None for r in files["seasons/2011.json"]["standings"])
    assert all(r["div_wins"] is not None for r in files["seasons/2012.json"]["standings"])


def test_boxscore_finals_add_up(files):
    for k, box in files.items():
        if not k.startswith("boxscores/"):
            continue
        for g in box["games"]:
            assert [s["slot"] for s in g["away"]["starters"]] == list(build.SLOTS)
            assert g["away"]["final"] == sum(s["points"] for s in g["away"]["starters"])
            assert g["home"]["final"] == sum(s["points"] for s in g["home"]["starters"]) + g["home"]["bonus"]


def test_playoffs_2024(files):
    games = files["playoffs/2024.json"]["games"]
    winners = {tuple(m["game_ids"]): m["winner"] for m in files["playoffs/2024.json"]["matchups"]}
    assert [(g["week"], g["type"], winners[(g["game_id"],)]) for g in games] == [
        (15, "Wild Card", "BB"), (15, "Wild Card", "CC"), (15, "Fifth", "LM"), (15, "Seventh", "BR"),
        (16, "Championship", "CC"), (16, "Third", "NH"), (17, "Pro Bowl", "BONE"), (18, "Futures Game", "ORIG"),
    ]  # fmt: skip
    futures = games[-1]
    assert futures["exhibition"] and futures["home"]["starters"][7] == {"slot": "DST", "points": 0, "player": None}


def test_player_file(files):
    p = files["players/aaron-rodgers.json"]
    assert (p["name"], p["position"], p["first_season"]) == ("Aaron Rodgers", "QB", 2011)
    assert p["image"] == "assets/img/players/aaron-rodgers.png"
    assert all(s["slot"] == "QB" for s in p["starts"])
    assert {v["award"] for v in p["award_votes"]} >= {"MVP"}
    assert all(isinstance(v["vote_value"], int | float) for v in p["award_votes"])
    assert len(files["players/index.json"]) == len(build.read_table(build.DATA / "players.csv"))


def test_starts_cover_every_start(files):
    n = sum(len(v) for k, v in files.items() if k.startswith("starts/"))
    expected = len(build.read_table(build.DATA / "starts.csv")) + len(
        build.read_table(build.DATA / "playoff_starts.csv")
    )
    assert n == expected


def test_whole_numbers_are_ints(files):
    assert "5.0" not in build.dumps(files["awards.json"])
    half = [v for a in files["awards.json"] for v in a["votes"] if v["vote_value"] == 0.5]
    assert half  # 2024 MVP split vote stays fractional
