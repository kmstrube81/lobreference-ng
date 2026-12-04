"""Phase 3b: playoff matchup results and award winners (decisions §3, League Constitution Amendments 4–5; Kasey
2026-12-04 for the awards).

Playoff matchups: a two-week game is one matchup stored as two `playoff_games` rows with the same season, type and
sides (2011-2018 for every game; 2020-2023 for the fifth/seventh-place games). Its result is the sum of both weeks.
A tie goes to the home team (decisions §3: "the home team always wins, regular season and postseason"; the higher
seed is home), so the 2012 fifth-place game (BB 196 at Arms 196 over two weeks) goes to Arms. Pro Bowl and Futures Game
ties have no winner (2021 Pro Bowl 112-112).

The Constitution's Amendment 5 says a consolation tie goes to the *lower* seed, which disagrees with decisions §3 for
types 5-7; decisions.md wins until Kasey rules (no 2019+ consolation game has tied, so only 2012 could change).

Awards (Kasey, 2026-12-04): MVP and Owner of the Year go to the highest vote total, ties are co-winners. Hall of Fame
needs 75% of the owners' yes votes: 4 (2012-2019; 2019's two new teams sat out a one-year probation, so 6 voters) and
6 (2020 on). Draft Dud (BAKER), Jay Cutler (CUTLER) and Rookie of the Year (ROOKIE) are recorded as winners only: every
nominee with a vote won (2022 has four Draft Duds, 2023 two).
"""

from __future__ import annotations

from collections import defaultdict

EXHIBITION = {0, 8}


def hof_threshold(season: int) -> int:
    return 4 if season < 2020 else 6


def matchups(games: list[dict]) -> list[dict]:
    """playoff_games rows of one season -> matchups, each {type_code, weeks, game_ids, away, home, seeds, totals,
    winner, decided_by}."""
    groups: dict[tuple, list[dict]] = defaultdict(list)
    for g in sorted(games, key=lambda g: (g["week"], g["game_id"])):
        groups[(g["type_code"], g["away_side"], g["home_side"])].append(g)
    out = []
    for (typ, away, home), legs in groups.items():
        a, h = sum(g["away_final"] for g in legs), sum(g["home_final"] for g in legs)
        g0 = legs[0]
        m = {"type_code": typ, "weeks": [g["week"] for g in legs], "game_ids": [g["game_id"] for g in legs],
             "away": away, "home": home, "away_seed": g0["away_seed"], "home_seed": g0["home_seed"],
             "away_total": a, "home_total": h}  # fmt: skip
        if a != h:
            m["winner"], m["decided_by"] = (home if h > a else away), "score"
        elif typ in EXHIBITION:
            m["winner"], m["decided_by"] = None, "tie"
        else:
            m["winner"], m["decided_by"] = home, "tie: home team wins"
        out.append(m)
    return out


def award_results(season: int, award: str, votes: list[dict]) -> dict:
    """votes: award_votes rows of one season and award -> {nominees: [{nominee, player_id, owner_id, total, yes}],
    winners: [nominee, ...]} (nominees by total, high first, then name)."""
    by: dict[str, dict] = {}
    for v in votes:
        n = by.setdefault(v["nominee"], {"nominee": v["nominee"], "player_id": v["player_id"],
                                         "owner_id": v["owner_id"], "total": 0, "votes": 0})  # fmt: skip
        n["total"] += v["vote_value"]
        n["votes"] += 1 if v["vote_value"] else 0  # HOF value-0 rows are inductee blurbs, not votes
    nominees = sorted(by.values(), key=lambda n: (-n["total"], n["nominee"]))
    for n in nominees:
        if isinstance(n["total"], float) and n["total"].is_integer():
            n["total"] = int(n["total"])
    if award in ("MVP", "OOTY"):
        best = nominees[0]["total"] if nominees else None
        winners = [n["nominee"] for n in nominees if n["total"] == best]
    elif award == "HOF":
        winners = [n["nominee"] for n in nominees if n["votes"] >= hof_threshold(season)]
    else:
        winners = [n["nominee"] for n in nominees if n["total"] > 0]
    out = {"nominees": nominees, "winners": winners}
    if award == "HOF":
        out["threshold"] = hof_threshold(season)
    return out
