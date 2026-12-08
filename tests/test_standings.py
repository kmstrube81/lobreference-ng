"""Phase 3b part 1: seeding tiebreaker (Constitution Amendment 3), playoff matchups, award winners."""

from __future__ import annotations

import pytest

from build import build, derived, standings
from ingest.common import DATA, read_table


@pytest.fixture(scope="module")
def files() -> dict[str, object]:
    return build.Site(build.load_db()).build()


def _season(files, year):
    return files[f"seasons/{year}.json"]


def test_computed_seeds_match_recorded_seeds(files):
    """Amendment 3 (2019) reproduces every recorded seed 2019-2025. Before 2019 the league used ESPN's default
    tiebreaker (Kasey, 2026-12-04): not recomputed, the recorded seeds are used."""
    for y in range(2011, 2026):
        seeding = _season(files, y)["seeding"]
        if y < 2019:
            assert (seeding["rule"], seeding["computed_matches"], seeding["source"]) == (
                "espn-default",
                None,
                "recorded",
            )
        else:
            assert (seeding["rule"], seeding["computed_matches"]) == ("constitution", True), y


def test_pre_2019_division_ranks_follow_recorded_seeds(files):
    s = _season(files, 2015)
    assert [(r["franchise_id"], r["seed"], r["division_rank"]) for r in s["standings"]] == [
        ("NH", 1, 1), ("499", 2, 1), ("RM", 3, 2), ("CC", 4, 2), ("BB", 5, 3), ("Arms", 6, 3),
    ]  # fmt: skip


def test_standings_sorted_by_seed(files):
    s = _season(files, 2024)
    assert [(r["franchise_id"], r["seed"], r["division_rank"]) for r in s["standings"]] == [
        ("BB", 1, 1), ("CC", 2, 1), ("499", 3, 2), ("NH", 4, 2), ("RM", 5, 3), ("LM", 6, 3), ("BR", 7, 4),
        ("Arms", 8, 4),
    ]  # fmt: skip
    assert "2024 {BB, CC}: BB by head-to-head points" in s["seeding"]["tiebreakers"]  # both 11-3, split 1-1


def test_2026_seeding(files):
    """Computed while the regular season is on; from the first saved playoff week, the seeds ESPN's bracket recorded.
    Whether those match the Amendment 3 computation (`computed_matches`) is a league question for Kasey, not a test
    failure: a mismatch would otherwise block every later weekly PR."""
    s = _season(files, 2026)
    assert s["seeding"]["error"] is None
    if s["seeding"]["source"] == "recorded":
        assert isinstance(s["seeding"]["computed_matches"], bool)
    else:
        assert s["seeding"]["source"] == "computed" and s["seeding"]["computed_matches"] is None
    assert sorted(r["seed"] for r in s["standings"]) == list(range(1, 9))


def _team(code, div, wins, games, pf, pa=0, div_w=0, div_g=0):
    return standings.Team(code, div, wins, games, div_w, div_g, pf, pa)


def test_three_team_tie_restarts_after_an_elimination():
    """A, B, C all 8-6, same division. Head-to-head among the three: A 3-1, C 2-2, B 1-3, so A goes on. B and C then
    restart at step 1: their own head-to-head is 1-1, so division record decides, and B (5-1) beats C (3-3) even though
    C had the better three-team head-to-head."""
    a = _team("A", "a", 8, 14, 1300, div_w=4, div_g=6)
    b = _team("B", "a", 8, 14, 1300, div_w=5, div_g=6)
    c = _team("C", "a", 8, 14, 1300, div_w=3, div_g=6)
    a.vs["B"] += [(True, 100), (True, 100)]
    a.vs["C"] += [(True, 100), (False, 90)]
    b.vs["A"] += [(False, 90), (False, 90)]
    b.vs["C"] += [(True, 100), (False, 90)]
    c.vs["A"] += [(False, 90), (True, 100)]
    c.vs["B"] += [(False, 90), (True, 100)]
    st = standings.Standings(2030, [a, b, c])
    assert [t.code for t in st.rank([a, b, c])] == ["A", "B", "C"]
    assert st.notes == ["2030 {A, B, C}: A by head-to-head", "2030 {B, C}: B by division record"]


def test_division_record_only_within_a_division():
    a, b = _team("A", "a", 8, 14, 1300, div_w=5, div_g=6), _team("B", "b", 8, 14, 1310, div_w=1, div_g=6)
    st = standings.Standings(2030, [a, b])
    assert [t.code for t in st.rank([a, b])] == ["B", "A"]  # interdivision: skips division record, B more points


def test_unbreakable_tie_stops_for_kasey():
    a, b = _team("A", "a", 8, 14, 1300, 1200), _team("B", "a", 8, 14, 1300, 1200)
    with pytest.raises(standings.TiebreakError, match="coin flip"):
        standings.Standings(2030, [a, b]).rank([a, b])


def test_seeding_third_place_team_can_take_seed_4():
    teams = [_team("A1", "a", 12, 14, 1500), _team("A2", "a", 11, 14, 1500), _team("A3", "a", 10, 14, 1500),
             _team("A4", "a", 2, 14, 1000), _team("B1", "b", 9, 14, 1400), _team("B2", "b", 6, 14, 1400),
             _team("B3", "b", 5, 14, 1300), _team("B4", "b", 1, 14, 900)]  # fmt: skip
    assert [t.code for t in standings.Standings(2030, teams).seeds()] == [
        "A1", "B1", "A2", "A3", "B2", "B3", "A4", "B4"
    ]  # fmt: skip


def test_champions(files):
    champs = {y: _season(files, y)["champion"] for y in range(2011, 2026)}
    assert champs == {2011: "CC", 2012: "RM", 2013: "499", 2014: "RM", 2015: "499", 2016: "RM", 2017: "NH",
                      2018: "RM", 2019: "499", 2020: "CC", 2021: "CC", 2022: "BB", 2023: "LM", 2024: "CC",
                      2025: "RM"}  # fmt: skip


def test_two_week_matchups_and_ties(files):
    fifth = next(m for m in files["playoffs/2012.json"]["matchups"] if m["type_code"] == 5)
    assert (fifth["weeks"], fifth["away_total"], fifth["home_total"]) == ([15, 16], 196, 196)
    assert (fifth["winner"], fifth["decided_by"]) == ("Arms", "tie: home team wins")
    pro_bowl = next(m for m in files["playoffs/2021.json"]["matchups"] if m["type_code"] == 0)
    assert (pro_bowl["winner"], pro_bowl["decided_by"]) == (None, "tie")


def test_hof_winners_match_drive_inductee_blurbs(files):
    """Drive's value-0 HOF rows are the inductees' blurbs (2016-2023)."""
    blurbs = {(int(v["season"]), v["nominee"]) for v in read_table(DATA / "award_votes.csv")
              if v["award"] == "HOF" and v["vote_value"] == "0"}  # fmt: skip
    got = {(a["season"], w) for a in files["awards.json"] if a["award"] == "HOF" and a["season"] <= 2023
           for w in a["winners"]}  # fmt: skip
    assert got == blurbs


def test_award_rules():
    votes = [{"nominee": n, "player_id": None, "owner_id": None, "vote_value": v} for n, v in
             (("X", 5), ("Y", 3), ("X", 3), ("Y", 5), ("Z", 1))]  # fmt: skip
    assert derived.award_results(2030, "MVP", votes)["winners"] == ["X", "Y"]  # co-winners on a tie
    hof = [{"nominee": "H", "player_id": None, "owner_id": None, "vote_value": 1}] * 5
    assert derived.award_results(2019, "HOF", hof)["winners"] == ["H"]  # 4 needed through 2019
    assert derived.award_results(2020, "HOF", hof)["winners"] == []  # 6 needed from 2020
    assert derived.award_results(2025, "HOF", hof)["threshold"] == 6
