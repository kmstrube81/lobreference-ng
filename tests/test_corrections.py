"""ingest/corrections.py: each correction type, and refusal when the source value isn't what the entry expects."""

import pytest

from ingest import corrections


def tables():
    return {
        "games": [{"game_id": 1, "away_final": 108, "home_final": 75}],
        "playoff_games": [
            {
                "game_id": 41,
                "away_side": "BB",
                "home_side": "CC",
                "away_seed": 5,
                "home_seed": 6,
                "away_final": 119,
                "home_final": 90,
                "hfa_adjustment": 0,
            },  # fmt: skip
        ],
        "playoff_starts": [
            {"game_id": 41, "side": "away", "slot": "QB"},
            {"game_id": 41, "side": "home", "slot": "QB"},
        ],
    }


def entry(**kw):
    return {"reason": "r", "source": "s", **kw}


def test_game_final():
    t, log = tables(), []
    corrections.apply(t, [entry(type="game_final", table="games", game_id=1, side="away", **{"from": 108, "to": 126})],
                      log.append)  # fmt: skip
    assert t["games"][0]["away_final"] == 126 and len(log) == 1


def test_from_mismatch_refuses():
    with pytest.raises(corrections.CorrectionError, match="expected 100"):
        corrections.apply(
            tables(),
            [entry(type="game_final", table="games", game_id=1, side="away", **{"from": 100, "to": 126})],
            print,
        )


def test_unknown_game_refuses():
    with pytest.raises(corrections.CorrectionError, match="not found"):
        corrections.apply(tables(), [entry(type="playoff_swap_sides", game_id=99)], print)


def test_swap_sides_swaps_seeds_finals_and_starts():
    t = tables()
    corrections.apply(t, [entry(type="playoff_swap_sides", game_id=41)], lambda m: None)
    g = t["playoff_games"][0]
    assert (g["away_side"], g["home_side"], g["away_seed"], g["home_seed"]) == ("CC", "BB", 6, 5)
    assert (g["away_final"], g["home_final"]) == (90, 119)
    assert sorted(s["side"] for s in t["playoff_starts"]) == ["away", "home"]
    assert t["playoff_starts"][0]["side"] == "home"  # BB's starter moved with BB


def test_swap_refuses_when_hfa_was_applied():
    t = tables()
    t["playoff_games"][0]["hfa_adjustment"] = 5
    with pytest.raises(corrections.CorrectionError, match="HFA"):
        corrections.apply(t, [entry(type="playoff_swap_sides", game_id=41)], print)


def test_playoff_seed():
    t = tables()
    corrections.apply(t, [entry(type="playoff_seed", game_id=41, side="home", **{"from": 6, "to": 3})], lambda m: None)
    assert t["playoff_games"][0]["home_seed"] == 3


def test_position_exceptions_are_left_to_validation():
    assert corrections.apply(tables(), [entry(type="position_exception", player_id="x")], print) == 0


def test_start_points_by_source_ref():
    t = {"starts": [{"source_ref": "bs1", "player_id": "p", "points": 7}]}
    corrections.apply(t, [entry(type="start_points", table="starts", source_ref="bs1", **{"from": 7, "to": 6})],
                      lambda m: None)  # fmt: skip
    assert t["starts"][0]["points"] == 6


def test_start_points_refuses_unknown_ref():
    with pytest.raises(corrections.CorrectionError, match="found 0 starts"):
        corrections.apply({"starts": []}, [entry(type="start_points", table="starts", source_ref="bs9",
                                                 **{"from": 1, "to": 2})], print)  # fmt: skip


def test_start_player_changes_who_started():
    t = {"starts": [{"source_ref": "bs4932", "player_id": "matt-bryant", "points": -2}]}
    corrections.apply(t, [entry(type="start_player", table="starts", source_ref="bs4932",
                                **{"from": "matt-bryant", "to": "matt-prater"})], lambda m: None)  # fmt: skip
    assert t["starts"][0]["player_id"] == "matt-prater" and t["starts"][0]["points"] == -2


def test_award_votes_drop():
    votes = [{"season": 2025, "award": "HOF", "nominee": n, "vote_value": 1} for n in ("A", "B", "B")]
    tables = {"award_votes": votes}
    entry = {"type": "award_votes_drop", "season": 2025, "award": "HOF", "nominee": "B", "count": 2,
             "reason": "r", "source": "s"}  # fmt: skip
    logged = []
    assert corrections.apply(tables, [entry], logged.append) == 1
    assert [v["nominee"] for v in tables["award_votes"]] == ["A"] and "2 votes dropped" in logged[0]
    with pytest.raises(corrections.CorrectionError, match="expected 2 rows, found 0"):
        corrections.apply(tables, [entry], logged.append)


def test_franchise_field():
    tables = {"franchises": [{"franchise_id": "LM", "location": "Wichita, KS", "stadium": "The Lodge"}]}
    entry = {"type": "franchise_field", "franchise_id": "LM", "field": "location", "from": "Wichita, KS",
             "to": "Marietta, GA", "reason": "r", "source": "s"}  # fmt: skip
    logged = []
    assert corrections.apply(tables, [entry], logged.append) == 1
    assert tables["franchises"][0]["location"] == "Marietta, GA" and "LM location" in logged[0]
    with pytest.raises(corrections.CorrectionError, match="expected 'Wichita, KS'"):
        corrections.apply(tables, [entry], logged.append)
    with pytest.raises(corrections.CorrectionError, match="field must be"):
        corrections.apply(tables, [{**entry, "field": "name"}], logged.append)
