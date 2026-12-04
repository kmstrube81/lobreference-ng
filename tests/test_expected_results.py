"""Expected results from docs/decisions.md §6, computed from the master CSVs (Phase 2e)."""

from __future__ import annotations

from collections import Counter, defaultdict

import pytest

from ingest.common import DATA, read_table


@pytest.fixture(scope="module")
def season_2024():
    games = [g for g in read_table(DATA / "games.csv") if g["season"] == "2024"]
    ids = {g["game_id"] for g in games}
    raw: dict[tuple[str, str], int] = defaultdict(int)  # (game_id, side) -> Σ starts
    for s in read_table(DATA / "starts.csv"):
        if s["game_id"] in ids:
            raw[(s["game_id"], s["side"])] += int(s["points"])
    return games, raw


def _winner(g: dict) -> str:  # home team wins ties (decisions §3)
    return g["home_franchise"] if int(g["home_final"]) >= int(g["away_final"]) else g["away_franchise"]


def test_2024_records(season_2024):
    games, _ = season_2024
    wins = Counter(_winner(g) for g in games)
    assert (wins["BB"], wins["NH"], wins["CC"], wins["499"]) == (11, 8, 11, 8)
    assert len(games) == 56  # the Wk 15 semifinal is not a regular-season game


def test_2024_raw_points_for(season_2024):
    games, raw = season_2024
    pf: Counter = Counter()
    for g in games:
        for side in ("away", "home"):
            pf[g[f"{side}_franchise"]] += raw[(g["game_id"], side)]
    assert (pf["BB"], pf["NH"]) == (1504, 1450)


def test_2024_bb_nh_head_to_head(season_2024):
    games, _ = season_2024
    h2h = Counter(_winner(g) for g in games if {g["home_franchise"], g["away_franchise"]} == {"BB", "NH"})
    assert h2h == {"BB": 2, "NH": 1}


def test_2024_wk3_tie_goes_to_home_cc(season_2024):
    games, _ = season_2024
    g = next(g for g in games if g["week"] == "3" and g["home_franchise"] == "CC")
    assert (g["away_franchise"], g["away_final"], g["home_final"], _winner(g)) == ("499", "84", "84", "CC")


def test_2024_corrected_games_add_up(season_2024):
    games, raw = season_2024
    for gid in ("612", "613", "615"):
        g = next(g for g in games if g["game_id"] == gid)
        assert int(g["away_final"]) == raw[(gid, "away")]
        assert int(g["home_final"]) == raw[(gid, "home")] + int(g["home_bonus"])
