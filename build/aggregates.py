"""Phase 3b part 2: franchise and owner aggregates, and player award badges (the legacy team / owner / player Stats
tabs).

Franchise (regular season unless noted):
  wins, losses, pf, pa (finals, with the home bonus), pf_raw, pa_raw (starters only)
  playoffs: appearances (seasons with a championship-bracket game: types 1, 2, 3), wins / losses in those matchups
  titles: championships (Becker Bowl matchup winner), division titles (division_rank 1 in a complete season with
          divisions; the legacy "<division> Champion" award)

Owners: the same numbers, credited to whoever owned the franchise in that game's week (owner_tenure, inclusive at both
ends; co-owners each get the game). Titles go to the owner(s) in the title game's week; division titles to the
owner(s) in the last regular-season week. Owner of the Year wins come from the award results.

Player badges (legacy player Stats `awards`): MVP / Draft Dud / Jay Cutler / Rookie of the Year / Hall of Fame wins,
"Champion" (started for the champion in its championship run: the Becker Bowl or, from 2019, its semifinal; rosters
are frozen in the playoffs, so a semifinal starter is part of the title team, Kasey 2026-12-04), "Pro Bowl" (started in
the Pro Bowl). The Futures Game
counts toward no award (decisions §3).
"""

from __future__ import annotations

from collections import defaultdict

BRACKET = frozenset({1, 2, 3})
AWARD_BADGES = {"MVP": "MVP", "BAKER": "Draft Dud", "CUTLER": "Jay Cutler Award", "ROOKIE": "Rookie of the Year",
                "HOF": "Hall of Fame"}  # fmt: skip


def _blank() -> dict:
    return {"wins": 0, "losses": 0, "pf": 0, "pa": 0, "pf_raw": 0, "pa_raw": 0, "playoff_appearances": 0,
            "playoff_wins": 0, "playoff_losses": 0, "championships": [], "division_titles": [],
            "owner_of_the_year": []}  # fmt: skip


def owners_at(tenure: list[dict], franchise: str, season: int, week: int) -> list[str]:
    return sorted(
        t["owner_id"] for t in tenure
        if t["franchise_id"] == franchise and (t["start_season"], t["start_week"]) <= (season, week)
        and (t["end_season"] is None or (season, week) <= (t["end_season"], t["end_week"]))
    )  # fmt: skip


def build(team_games: list[dict], matchups: dict[int, list[dict]], division_winners: dict[int, list[str]],
          reg_weeks: dict[int, int], tenure: list[dict], ooty: dict[int, list[str]]) -> tuple[dict, dict]:  # fmt: skip
    """team_games: v_team_games rows; matchups: season -> derived.matchups(); division_winners: season -> franchise
    ids; ooty: season -> owner_ids. Returns (franchise -> totals, owner -> totals)."""
    teams: dict[str, dict] = defaultdict(_blank)
    owners: dict[str, dict] = defaultdict(_blank)

    def credit(code: str, season: int, week: int):
        return [teams[code]] + [owners[o] for o in owners_at(tenure, code, season, week)]

    for g in team_games:
        for agg in credit(g["franchise_id"], g["season"], g["week"]):
            agg["wins" if g["win"] else "losses"] += 1
            for k in ("pf", "pa", "pf_raw", "pa_raw"):
                agg[k] += g[k]
    for season, ms in matchups.items():
        bracket = [m for m in ms if m["type_code"] in BRACKET]
        week = max((w for m in bracket for w in m["weeks"]), default=None)
        for code in sorted({s for m in bracket for s in (m["away"], m["home"])}):
            for agg in credit(code, season, week):
                agg["playoff_appearances"] += 1
        for m in bracket:
            last = m["weeks"][-1]
            for code in (m["away"], m["home"]):
                for agg in credit(code, season, last):
                    if m["winner"] is not None:
                        agg["playoff_wins" if m["winner"] == code else "playoff_losses"] += 1
            if m["type_code"] == 1 and m["winner"] is not None:
                for agg in credit(m["winner"], season, last):
                    agg["championships"].append(season)
    for season, codes in division_winners.items():
        for code in codes:
            for agg in credit(code, season, reg_weeks[season]):
                agg["division_titles"].append(season)
    for season, ids in ooty.items():
        for o in ids:
            owners[o]["owner_of_the_year"].append(season)
    for agg in list(teams.values()) + list(owners.values()):
        for k in ("championships", "division_titles", "owner_of_the_year"):
            agg[k] = sorted(set(agg[k]))
    for agg in teams.values():
        del agg["owner_of_the_year"]
    return dict(teams), dict(owners)


def player_badges(award_results: list[dict], starts: list[dict], champions: dict[int, str | None]) -> dict:
    """player_id -> [{season, award}] sorted by season then award."""
    out: dict[str, set] = defaultdict(set)
    for a in award_results:
        if a["award"] not in AWARD_BADGES:
            continue
        won = set(a["winners"])
        for n in a["nominees"]:
            if n["nominee"] in won and n["player_id"]:
                out[n["player_id"]].add((a["season"], AWARD_BADGES[a["award"]]))
    for s in starts:
        if s["player_id"] is None or s["kind"] != "post":
            continue
        if s["type_code"] == 0:
            out[s["player_id"]].add((s["season"], "Pro Bowl"))
        elif s["type_code"] in (1, 2) and champions.get(s["season"]) == s["team"]:
            out[s["player_id"]].add((s["season"], "Champion"))
    return {pid: [{"season": y, "award": a} for y, a in sorted(v)] for pid, v in out.items()}
