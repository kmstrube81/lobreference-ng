"""2025 from the workbook + ESPN (Phase 2c): expected results pinned from decisions §6 2025."""

from __future__ import annotations

import re
from collections import Counter

import pytest

from ingest import recent_seasons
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
    rows = [g for g in read_table(DATA / "playoff_games.csv") if g["season"] == "2025" and g["source"] == "espn"]
    got = {(g["week"], g["type_code"], g["away_side"], g["home_side"], g["away_final"], g["home_final"]) for g in rows}
    assert got == {
        ("15", "2", "CC", "RM", "140", "144"),  # semis: RM 136 + 8 HFA
        ("15", "2", "NH", "499", "87", "108"),  # 499 100 + 8 HFA
        ("15", "5", "BB", "Arms", "118", "119"),  # fifth place: seeds 6 v 5 (Kasey 2026-12-04)
        ("15", "7", "LM", "BR", "123", "87"),  # seventh place: seeds 8 v 7
        ("16", "1", "499", "RM", "107", "119"),  # Becker Bowl XV
        ("16", "3", "CC", "NH", "121", "131"),
    }  # week-16 losers-ladder games (LM-Arms, BR-BB) are ESPN-only filler, not stored


def test_2025_wk15_arms_empty_dst_slot():
    g = next(g for g in read_table(DATA / "playoff_games.csv") if g["season"] == "2025" and g["home_side"] == "Arms"
             and g["week"] == "15")  # fmt: skip
    dst = next(s for s in _starts("playoff_starts", g["game_id"]) if s["side"] == "home" and s["slot"] == "DST")
    assert (dst["player_id"], dst["points"]) == ("", "0")


@pytest.mark.parametrize(
    ("tier", "week", "seeds", "code"),
    [
        ("WINNERS_BRACKET", 15, (4, 1), 2),
        ("LOSERS_CONSOLATION_LADDER", 15, (6, 5), 5),
        ("LOSERS_CONSOLATION_LADDER", 15, (8, 7), 7),
        ("WINNERS_BRACKET", 16, (2, 1), 1),
        ("WINNERS_CONSOLATION_LADDER", 16, (4, 3), 3),
        ("LOSERS_CONSOLATION_LADDER", 16, (8, 5), None),  # ESPN-only filler, not stored
    ],
)
def test_playoff_type(tier, week, seeds, code):
    assert recent_seasons.playoff_type(tier, week, 15, seeds) == code


def test_unknown_tier_fails_loudly():
    with pytest.raises(recent_seasons.SeasonImportError, match="no type code"):
        recent_seasons.playoff_type("SOMETHING_NEW", 15, 15, (4, 1))
    with pytest.raises(recent_seasons.SeasonImportError, match="5 v 6 or 7 v 8"):
        recent_seasons.playoff_type("LOSERS_CONSOLATION_LADDER", 15, 15, (7, 5))


def _game(tier, away, home):
    return {"period": 15, "tier": tier, "away_franchise": away, "home_franchise": home}


def test_check_bracket():
    """2026: ESPN's playoffSeed had BB 4th; the bracket Kasey set by hand (and the Constitution) has CC 4th."""
    seeds = {"NH": 1, "LM": 2, "499": 3, "CC": 4, "RM": 5, "BB": 6, "BR": 7, "Arms": 8}
    ladder = "LOSERS_CONSOLATION_LADDER"
    week15 = [_game("WINNERS_BRACKET", "CC", "NH"), _game("WINNERS_BRACKET", "499", "LM"),
              _game(ladder, "BB", "RM"), _game(ladder, "Arms", "BR")]  # fmt: skip
    recent_seasons.check_bracket(2026, seeds, week15)
    espn = {**seeds, "BB": 4, "CC": 5, "RM": 6}
    with pytest.raises(recent_seasons.SeasonImportError, match="don't match ESPN's bracket"):
        recent_seasons.check_bracket(2026, espn, week15)


def test_2026_playoff_seeds_follow_the_constitution():
    """Stored seeds are the Amendment 3 computation, which must agree with ESPN's week-15 bracket."""
    games = [g for g in read_table(DATA / "playoff_games.csv") if g["season"] == "2026"]
    first = [g for g in games if g["week"] == "15"]
    assert not games or len(first) == 4
    pairs = {frozenset((int(g["away_seed"]), int(g["home_seed"]))) for g in first}
    assert not first or pairs == {frozenset(p) for p in ((1, 4), (2, 3), (5, 6), (7, 8))}


# ---------------------------------------------------------------- 2026 (ESPN is the source; Phase 2d)
def test_2026_records_match_espn():
    """Every final week saved so far, and each team's wins match ESPN's own record in the saved season.json (checked
    against the saved data rather than a date, so the weekly ingest doesn't break it)."""
    import json

    from ingest import weekly
    from ingest.common import RAW
    from ingest.drive import ESPN_TEAM_ID

    season = json.loads((RAW / "espn" / "2026" / "season.json").read_text(encoding="utf-8"))
    games = _games(2026)
    regular = [w for w in weekly.final_weeks(season) if w <= 14]
    assert sorted({int(g["week"]) for g in games}) == regular
    assert regular[:12] == list(range(1, 13))  # at least weeks 1-12 (final at the first pull, 2026-12-03)
    wins: Counter = Counter()
    for g in games:
        home = int(g["home_final"]) >= int(g["away_final"])  # ties: the home team wins (decisions §3)
        wins[g["home_franchise"] if home else g["away_franchise"]] += 1
    code = {v: k for k, v in ESPN_TEAM_ID.items()}
    assert dict(wins) == {code[t["id"]]: t["record"]["overall"]["wins"] for t in season["teams"]}


def test_2026_starts_come_from_espn():
    g = next(g for g in _games(2026) if g["week"] == "4" and "Arms" in (g["home_franchise"], g["away_franchise"]))
    assert g["source"] == "espn"
    side = "home" if g["home_franchise"] == "Arms" else "away"
    rows = {s["player_id"]: s for s in _starts("starts", g["game_id"]) if s["side"] == side}
    # decisions §6 2026: the workbook's Egbuka 7 is wrong; ESPN's 1 stands, and source_ref is the ESPN player id
    assert (rows["emeka-egbuka"]["points"], rows["emeka-egbuka"]["source_ref"]) == ("1", "4567750")
    assert len(rows) == 9


def test_2026_workbook_differences_are_reported_not_applied():
    """Every 2026 workbook-vs-ESPN difference is listed with ESPN's value, and the starts hold ESPN's value. (Which
    differences there are depends on the workbook Kasey last uploaded, so none is pinned here; the Egbuka one is in
    test_2026_starts_come_from_espn.)"""
    text = (DATA.parent / "docs" / "reconciliation" / "workbook-vs-espn.md").read_text(encoding="utf-8")
    lines = [ln for ln in text.splitlines() if ln.startswith("- 2026")]
    pattern = re.compile(r"- 2026 wk (\d+) (\S+) (\S+): (\S+) workbook \S+ vs ESPN (-?\d+) .* ESPN is the source")
    for ln in lines:
        m = pattern.match(ln)
        assert m, ln
        week, team, slot, pid, espn = m.groups()
        g = next(g for g in _games(2026) if g["week"] == week and team in (g["home_franchise"], g["away_franchise"]))
        side = "home" if g["home_franchise"] == team else "away"
        rows = [s for s in _starts("starts", g["game_id"]) if s["side"] == side and s["player_id"] == pid]
        assert [s["points"] for s in rows] == [espn], ln
