"""Phase 3b part 2: player Points / Starts / Avg / Rank / PosRank, the Player_Index "Scoring", "Playoff Scoring" and
"Championship Scoring" tabs, plus personal bests.

Scopes (decisions §3):
  reg            regular-season starts
  post           postseason starts in real playoff games: types 1, 2, 3, 5, 6, 7. The Pro Bowl (0) doesn't count
                 toward point totals (it is a postseason award) and the Futures Game (8) counts toward nothing.
  championship   the championship run: starts by the two Becker Bowl teams in that season's winners-bracket games
                 (the final, type 1, and from 2019 their semifinals, type 2), so a run is two starts as with the
                 two-week finals of 2011-2018 (Kasey, 2026-12-04; legacy leagueofbrothersfunctions.gs:1913)

Each scope has an all-time table plus one per season and one per franchise (the franchise the player started for).
Ranks follow the legacy `rankPlayers` (apps-script/boxscorefunctions.gs:5550): only players with a start in the
slice are ranked, by points, high first; equal points share a rank and the next rank skips ("1, 2, 2, 4"). PosRank is
the same within the player's position. Avg = points / starts, rounded to 2 decimals.

Personal bests (regular season only, like the legacy Stats tab): the highest, lowest and first score, each with
season, week, team, opponent and home flag. The earliest start wins a tie for highest or lowest.
"""

from __future__ import annotations

from collections import defaultdict

POST_TYPES = frozenset({1, 2, 3, 5, 6, 7})
SCOPES = ("reg", "post", "championship")


def scope_of(start: dict, finalists: dict[int, set[str]]) -> set[str]:
    if start["kind"] == "reg":
        return {"reg"}
    if start["type_code"] not in POST_TYPES:
        return set()
    if start["type_code"] in (1, 2) and start["team"] in finalists.get(start["season"], set()):
        return {"post", "championship"}
    return {"post"}


def _rank(rows: dict[str, dict], position: dict[str, str]) -> None:
    """rows: player_id -> {points, starts}; adds avg, rank, pos_rank in place."""
    order = sorted(rows, key=lambda p: (-rows[p]["points"], p))
    prev, rank = None, 0
    pos_prev: dict[str, tuple] = {}
    pos_count: dict[str, int] = defaultdict(int)
    for i, pid in enumerate(order, start=1):
        r = rows[pid]
        r["avg"] = round(r["points"] / r["starts"], 2)
        if r["points"] != prev:
            rank, prev = i, r["points"]
        r["rank"] = rank
        pos = position[pid]
        pos_count[pos] += 1
        last = pos_prev.get(pos)
        r["pos_rank"] = last[1] if last and last[0] == r["points"] else pos_count[pos]
        pos_prev[pos] = (r["points"], r["pos_rank"])


def stats(starts: list[dict], position: dict[str, str]) -> dict[str, dict]:
    """starts: v_starts rows. Returns {scope: {"all": {pid: row}, "seasons": {year: {pid: row}},
    "franchises": {code: {pid: row}}}} with ranks."""
    finalists: dict[int, set[str]] = defaultdict(set)
    for s in starts:
        if s["kind"] == "post" and s["type_code"] == 1:
            finalists[s["season"]].add(s["team"])
    out: dict[str, dict] = {}
    for scope in SCOPES:
        tables: dict[tuple, dict[str, dict]] = defaultdict(dict)
        for s in starts:
            if s["player_id"] is None or scope not in scope_of(s, finalists):
                continue
            for key in (("all",), ("seasons", s["season"]), ("franchises", s["team"])):
                row = tables[key].setdefault(s["player_id"], {"points": 0, "starts": 0})
                row["points"] += s["points"]
                row["starts"] += 1
        for rows in tables.values():
            _rank(rows, position)
        out[scope] = {"all": tables.get(("all",), {}), "seasons": {}, "franchises": {}}
        for key, rows in sorted(tables.items(), key=lambda kv: str(kv[0])):
            if key[0] != "all":
                out[scope][key[0]][key[1]] = rows
    return out


def bests(starts: list[dict]) -> dict[str, dict]:
    """player_id -> {high, low, first}, each {points, season, week, team, opponent, home, game_id}."""
    out: dict[str, dict] = {}
    for s in sorted(starts, key=lambda s: (s["season"], s["week"], s["game_id"])):
        if s["kind"] != "reg" or s["player_id"] is None:
            continue
        rec = {k: s[k] for k in ("points", "season", "week", "team", "opponent", "home", "game_id")}
        b = out.setdefault(s["player_id"], {"high": rec, "low": rec, "first": rec})
        if s["points"] > b["high"]["points"]:
            b["high"] = rec
        if s["points"] < b["low"]["points"]:
            b["low"] = rec
    return out


def player_view(all_stats: dict[str, dict], pid: str) -> dict:
    """One player's slice of every table: {scope: {all, seasons{year: row}, franchises{code: row}}}."""
    view = {}
    for scope, t in all_stats.items():
        view[scope] = {
            "all": t["all"].get(pid),
            "seasons": {str(y): rows[pid] for y, rows in t["seasons"].items() if pid in rows},
            "franchises": {c: rows[pid] for c, rows in t["franchises"].items() if pid in rows},
        }
    return view
