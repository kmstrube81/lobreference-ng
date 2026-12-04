"""2025 from the workbook + ESPN (Phase 2c): expected results pinned from decisions §6 2025."""

from __future__ import annotations

from collections import Counter

import pytest

from ingest import workbook_season
from ingest.common import DATA, read_table


def _games(season: int) -> list[dict]:
    return [g for g in read_table(DATA / "games.csv") if g["season"] == str(season)]


def _starts(table: str, game_id: str) -> list[dict]:
    return [s for s in read_table(DATA / f"{table}.csv") if s["game_id"] == game_id]


def test_2025_final_records():
    wins: Counter = Counter()
    for g in _games(2025):  # home team wins ties (decisions §3)
        home = int(g["home_final"]) >= int(g["away_final"])
        wins[g["home_franchise"] if home else g["away_franchise"]] += 1
    assert dict(wins) == {"RM": 9, "499": 9, "NH": 8, "CC": 8, "Arms": 7, "BB": 6, "BR": 5, "LM": 4}


def test_2025_wk10_nh_arms_tie_after_demercado_fix():
    g = next(g for g in _games(2025) if g["week"] == "10" and g["home_franchise"] == "NH")
    assert (g["away_franchise"], g["away_final"], g["home_final"]) == ("Arms", "110", "110")
    starts = _starts("starts", g["game_id"])
    assert sum(int(s["points"]) for s in starts if s["side"] == "home") == 108  # 110 - home bonus 2
    assert {s["player_id"]: s["points"] for s in starts}["emari-demercado"] == "10"


def test_2025_wk2_rm_kicker_is_cam_little():
    g = next(g for g in _games(2025) if g["week"] == "2" and "RM" in (g["home_franchise"], g["away_franchise"]))
    side = "home" if g["home_franchise"] == "RM" else "away"
    k = next(s for s in _starts("starts", g["game_id"]) if s["side"] == side and s["slot"] == "K")
    assert (k["player_id"], k["points"], k["source_ref"]) == ("cam-little", "10", "2025!C122")


def test_2025_playoffs():
    rows = [g for g in read_table(DATA / "playoff_games.csv") if g["season"] == "2025"]
    got = {(g["week"], g["type_code"], g["away_side"], g["home_side"], g["away_final"], g["home_final"]) for g in rows}
    assert got == {
        ("15", "2", "CC", "RM", "140", "144"),  # semis: RM 136 + 8 HFA
        ("15", "2", "NH", "499", "87", "108"),  # 499 100 + 8 HFA
        ("15", "6", "BB", "Arms", "118", "119"),
        ("15", "6", "LM", "BR", "123", "87"),
        ("16", "1", "499", "RM", "107", "119"),  # Becker Bowl XV
        ("16", "3", "CC", "NH", "121", "131"),
        ("16", "5", "LM", "Arms", "29", "114"),
        ("16", "7", "BR", "BB", "67", "117"),
    }


def test_2025_wk15_arms_empty_dst_slot():
    g = next(g for g in read_table(DATA / "playoff_games.csv") if g["season"] == "2025" and g["home_side"] == "Arms"
             and g["week"] == "15")  # fmt: skip
    dst = next(s for s in _starts("playoff_starts", g["game_id"]) if s["side"] == "home" and s["slot"] == "DST")
    assert (dst["player_id"], dst["points"]) == ("", "0")


@pytest.mark.parametrize(
    ("tier", "week", "winners", "sides", "code"),
    [
        ("WINNERS_BRACKET", 15, set(), ("CC", "RM"), 2),
        ("LOSERS_CONSOLATION_LADDER", 15, set(), ("BB", "Arms"), 6),
        ("WINNERS_BRACKET", 16, set(), ("499", "RM"), 1),
        ("WINNERS_CONSOLATION_LADDER", 16, set(), ("CC", "NH"), 3),
        ("LOSERS_CONSOLATION_LADDER", 16, {"Arms", "LM"}, ("LM", "Arms"), 5),
        ("LOSERS_CONSOLATION_LADDER", 16, {"Arms", "LM"}, ("BR", "BB"), 7),
    ],
)
def test_playoff_type(tier, week, winners, sides, code):
    assert workbook_season.playoff_type(tier, week, 15, winners, sides) == code


def test_unknown_tier_fails_loudly():
    with pytest.raises(workbook_season.WorkbookSeasonError, match="no type code"):
        workbook_season.playoff_type("SOMETHING_NEW", 15, 15, set(), ("CC", "RM"))
