"""2024 playoffs + 2024/2025 Pro Bowl and Futures Game from the workbook panels (Phase 2e, decisions §6)."""

from __future__ import annotations

import pytest

from ingest import workbook_playoffs
from ingest.common import DATA, read_table


def _games(season: int) -> list[dict]:
    return [g for g in read_table(DATA / "playoff_games.csv") if g["season"] == str(season)]


def _lineup(game: dict, side: str) -> dict[str, tuple[str, str]]:
    return {s["slot"]: (s["player_id"], s["points"]) for s in read_table(DATA / "playoff_starts.csv")
            if s["game_id"] == game["game_id"] and s["side"] == side}  # fmt: skip


def _key(g: dict) -> tuple:
    return tuple(g[k] for k in ("week", "type_code", "away_side", "home_side", "away_seed", "home_seed",
                                "hfa_adjustment", "away_final", "home_final", "source"))  # fmt: skip


def test_2024_games_match_decisions_6():
    assert {_key(g) for g in _games(2024)} == {
        ("15", "2", "NH", "BB", "4", "1", "14", "108", "133", "workbook"),  # BB 119 + 14 HFA
        ("15", "2", "499", "CC", "3", "2", "14", "86", "153", "workbook"),  # CC 139 + 14 HFA
        ("16", "1", "CC", "BB", "2", "1", "0", "142", "109", "workbook"),  # Becker Bowl XIV
        ("15", "6", "LM", "RM", "6", "5", "0", "78", "47", "espn"),  # consolation ladder (ESPN pull, not in panels)
        ("15", "6", "Arms", "BR", "8", "7", "0", "76", "95", "espn"),
        ("16", "3", "NH", "499", "4", "3", "0", "140", "126", "espn"),  # third place
        ("16", "5", "BR", "LM", "7", "6", "0", "111", "89", "espn"),  # ladder winners
        ("16", "7", "Arms", "RM", "8", "5", "0", "54", "92", "espn"),  # ladder losers
        ("17", "0", "BONE", "KNUCK", "1", "2", "0", "116", "101", "workbook"),  # #1 seed BB is a Bonehead
        ("18", "8", "EXP", "ORIG", "", "", "0", "78", "132", "workbook"),
    }


def test_2025_exhibitions():
    got = {_key(g) for g in _games(2025) if g["source"] == "workbook"}
    assert got == {
        ("17", "0", "BONE", "KNUCK", "1", "2", "0", "175", "95", "workbook"),  # #1 seed RM is a Bonehead
        ("18", "8", "EXP", "ORIG", "", "", "0", "83", "60", "workbook"),
    }


def test_game_ids_in_date_order():
    """Seasons never go backwards; from 2024 (after Drive's own IDs) weeks don't either."""
    games = sorted(read_table(DATA / "playoff_games.csv"), key=lambda g: int(g["game_id"]))
    assert [int(g["season"]) for g in games] == sorted(int(g["season"]) for g in games)
    recent = [(int(g["season"]), int(g["week"])) for g in games if int(g["season"]) >= 2024]
    assert recent == sorted(recent)


def test_pro_bowl_relabel():
    """Kasey 2026-12-03: 2nd "RB" row = FLEX, the FLEX WR = WR/TE."""
    g = next(g for g in _games(2024) if g["type_code"] == "0")
    knuck = _lineup(g, "home")
    assert knuck["RB"] == ("derrick-henry", "21")
    assert knuck["FLEX1"] == ("saquon-barkley", "16")  # labelled "RB"
    assert knuck["WRTE"] == ("nico-collins", "5")  # labelled "FLEX"
    assert knuck["FLEX2"] == ("josh-jacobs", "10")
    assert knuck["DST"] == ("steelers-dst", "1")


@pytest.mark.parametrize("season", [2024, 2025])
def test_futures_has_empty_dst(season):
    g = next(g for g in _games(season) if g["type_code"] == "8")
    for side in ("away", "home"):
        lineup = _lineup(g, side)
        assert len(lineup) == 9
        assert lineup["DST"] == ("", "0")


def test_futures_2025_wrte_is_the_labelled_te():
    g = next(g for g in _games(2025) if g["type_code"] == "8")
    orig = _lineup(g, "home")
    assert orig["WRTE"] == ("aj-barner", "1")  # labelled "WR/TE"
    assert orig["TE"] == ("tyler-warren", "2")


def test_becker_bowl_bills_17_and_total_panel_diff_reported():
    g = next(g for g in _games(2024) if g["type_code"] == "1")
    assert _lineup(g, "home")["DST"] == ("bills-dst", "17")
    recon = workbook_playoffs.RECON.read_text(encoding="utf-8")
    assert "**2 differences.**" in recon
    assert "**0 differences.**" in recon  # panels vs ESPN weeks 15-16


def test_panel_games_take_espn_slots():
    g = next(g for g in _games(2024) if g["type_code"] == "1")
    bb = _lineup(g, "home")
    # panel order would give Irving FLEX1, St. Brown WR, Chase WRTE, Nabers FLEX2; ESPN's real slots differ
    assert (bb["WR"][0], bb["WRTE"][0], bb["FLEX1"][0], bb["FLEX2"][0]) == (
        "ja-marr-chase", "amon-ra-st-brown", "malik-nabers", "bucky-irving")  # fmt: skip
    starts = [s for s in read_table(DATA / "playoff_starts.csv") if s["game_id"] == g["game_id"]]
    assert all(s["source_ref"].startswith("2024!") for s in starts)  # rows still cite the workbook cells


def test_unlabelled_slots():
    imp = workbook_playoffs.PlayoffPanels.__new__(workbook_playoffs.PlayoffPanels)
    pos = {"q": "QB", "r1": "RB", "r2": "RB", "w1": "WR", "w2": "WR", "w3": "WR", "t": "TE", "d": "DST", "k": "K"}
    imp.position = pos
    lineup = [{"player_id": p} for p in ("q", "r1", "r2", "w1", "w2", "w3", "t", "d", "k")]
    slots = {s["player_id"]: s["slot"] for s in imp._slots(lineup, "test")}
    assert slots == {"q": "QB", "r1": "RB", "r2": "FLEX1", "w1": "WR", "w2": "WRTE", "w3": "FLEX2", "t": "TE",
                     "d": "DST", "k": "K"}  # fmt: skip
    pos.update(r3="RB")  # three RBs and two WRs: the 2nd WR still takes WRTE
    lineup = [{"player_id": p} for p in ("q", "r1", "r2", "r3", "w1", "w2", "t", "d", "k")]
    slots = {s["player_id"]: s["slot"] for s in imp._slots(lineup, "test")}
    assert (slots["r2"], slots["r3"], slots["w2"]) == ("FLEX1", "FLEX2", "WRTE")
    lineup = [{"player_id": p} for p in ("q", "q", "r1", "w1", "w2", "w3", "t", "d", "k")]
    with pytest.raises(workbook_playoffs.PlayoffPanelError):
        imp._slots(lineup, "test")
