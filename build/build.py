"""Phase 3a: master CSVs (data/*.csv) -> SQLite (build/out/lob.sqlite) -> static JSON (dist/data/).

Usage:  python -m build.build [--data DIR] [--out DIR]       (or `make build` / `python tasks.py build`)

The SQLite file is a build artifact (never committed, never hand-edited): every table from docs/schema.md loaded with
its types, plus the views below, which hold the only game logic in this phase. Page JSON is written from the views,
one shape per file type (documented in docs/schema.md "Site JSON"). Output is deterministic: keys sorted, lists in a
fixed order, so two builds of the same data are byte-identical.

Views:
  v_game_results  every regular-season game with raw totals (Σ starts), the winner and loser. Ties go to the home
                  team (decisions §3); W/L is never stored (validation R4).
  v_team_games    one row per franchise per regular-season game: own/opponent finals and raw points, win flag,
                  home flag, division game flag.
  v_standings     per season and franchise: W-L, PF/PA (finals, i.e. with the home bonus) and raw PF/PA, division,
                  home and away records (division record null in a season without divisions, 2011).
                  Unranked here; seeds and division ranks come from build/standings.py (Constitution tiebreaker).
  v_starts        every start (regular and postseason) with its game context: kind (`reg` / `post`), season, week,
                  type_code, the side's franchise or exhibition id, opponent, home flag.
  v_owner_weeks   (owner, franchise, season) for every season a tenure stint touches (co-owners included).

Phase 3b: seeds / division ranks (build/standings.py), playoff matchups and award winners (build/derived.py). Player
totals, ranks and personal bests are 3b part 2.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sqlite3
import sys
from collections import defaultdict
from pathlib import Path

from build import aggregates, content, derived, feed, players, standings
from ingest.common import DATA, ROOT, read_table
from ingest.schema import PLAYOFF_TYPES, SLOTS, TABLES

OUT_DB = ROOT / "build" / "out" / "lob.sqlite"
DIST = ROOT / "dist"
SITE = ROOT / "site"
SQL_TYPE = {"int": "INTEGER", "intenum": "INTEGER", "num": "REAL"}
SLOT_ORDER = {s: i for i, s in enumerate(SLOTS)}

VIEWS = """
CREATE VIEW v_raw AS
  SELECT game_id, side, SUM(points) AS raw FROM starts GROUP BY game_id, side;

CREATE VIEW v_game_results AS
  SELECT g.*, COALESCE(a.raw, 0) AS away_raw, COALESCE(h.raw, 0) AS home_raw,
         CASE WHEN g.home_final >= g.away_final THEN g.home_franchise ELSE g.away_franchise END AS winner,
         CASE WHEN g.home_final >= g.away_final THEN g.away_franchise ELSE g.home_franchise END AS loser
  FROM games g
  LEFT JOIN v_raw a ON a.game_id = g.game_id AND a.side = 'away'
  LEFT JOIN v_raw h ON h.game_id = g.game_id AND h.side = 'home';

CREATE VIEW v_team_games AS
  SELECT r.game_id, r.season, r.week, t.franchise_id, t.opponent, t.home,
         CASE WHEN t.home = 1 THEN r.home_final ELSE r.away_final END AS pf,
         CASE WHEN t.home = 1 THEN r.away_final ELSE r.home_final END AS pa,
         CASE WHEN t.home = 1 THEN r.home_raw ELSE r.away_raw END AS pf_raw,
         CASE WHEN t.home = 1 THEN r.away_raw ELSE r.home_raw END AS pa_raw,
         (r.winner = t.franchise_id) AS win,
         (fa.division = fb.division) AS division_game  -- NULL when the season has no divisions (2011)
  FROM v_game_results r
  JOIN (SELECT game_id, home_franchise AS franchise_id, away_franchise AS opponent, 1 AS home FROM games
        UNION ALL
        SELECT game_id, away_franchise, home_franchise, 0 FROM games) t ON t.game_id = r.game_id
  JOIN franchise_seasons fa ON fa.season = r.season AND fa.franchise_id = t.franchise_id
  JOIN franchise_seasons fb ON fb.season = r.season AND fb.franchise_id = t.opponent;

CREATE VIEW v_standings AS
  SELECT season, franchise_id,
         SUM(win) AS wins, SUM(1 - win) AS losses,
         SUM(pf) AS pf, SUM(pa) AS pa, SUM(pf_raw) AS pf_raw, SUM(pa_raw) AS pa_raw,
         SUM(CASE WHEN division_game IS NULL THEN NULL WHEN division_game THEN win ELSE 0 END) AS div_wins,
         SUM(CASE WHEN division_game IS NULL THEN NULL WHEN division_game THEN 1 - win ELSE 0 END) AS div_losses,
         SUM(CASE WHEN home THEN win ELSE 0 END) AS home_wins,
         SUM(CASE WHEN home THEN 1 - win ELSE 0 END) AS home_losses,
         SUM(CASE WHEN home THEN 0 ELSE win END) AS away_wins,
         SUM(CASE WHEN home THEN 0 ELSE 1 - win END) AS away_losses
  FROM v_team_games GROUP BY season, franchise_id;

CREATE VIEW v_starts AS
  SELECT 'reg' AS kind, g.season, g.week, NULL AS type_code, s.game_id, s.side,
         CASE s.side WHEN 'home' THEN g.home_franchise ELSE g.away_franchise END AS team,
         CASE s.side WHEN 'home' THEN g.away_franchise ELSE g.home_franchise END AS opponent,
         (s.side = 'home') AS home, s.slot, s.player_id, s.points
  FROM starts s JOIN games g ON g.game_id = s.game_id
  UNION ALL
  SELECT 'post', g.season, g.week, g.type_code, s.game_id, s.side,
         CASE s.side WHEN 'home' THEN g.home_side ELSE g.away_side END,
         CASE s.side WHEN 'home' THEN g.away_side ELSE g.home_side END,
         (s.side = 'home'), s.slot, s.player_id, s.points
  FROM playoff_starts s JOIN playoff_games g ON g.game_id = s.game_id;

CREATE VIEW v_owner_weeks AS
  SELECT DISTINCT t.owner_id, t.franchise_id, s.season
  FROM owner_tenure t JOIN seasons s
    ON s.season >= t.start_season AND (t.end_season IS NULL OR s.season <= t.end_season);
"""


# ---------------------------------------------------------------- SQLite
def _value(kind: str, v: str):
    if v == "":
        return None
    if kind in ("int", "intenum"):
        return int(v)
    if kind == "num":
        f = float(v)
        return int(f) if f.is_integer() else f
    return v


def load_db(data_dir: Path = DATA, path: Path | None = None) -> sqlite3.Connection:
    """All master CSVs into SQLite (in memory when path is None) + the views."""
    if path is not None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.unlink(missing_ok=True)
    db = sqlite3.connect(":memory:" if path is None else path)
    db.row_factory = sqlite3.Row
    for name, table in TABLES.items():
        cols = ", ".join(f'"{c.name}" {SQL_TYPE.get(c.kind, "TEXT")}' for c in table.cols)
        pk = ", ".join(f'"{c}"' for c in table.pk)
        db.execute(f'CREATE TABLE "{name}" ({cols}, PRIMARY KEY ({pk}))')
        csv_path = data_dir / f"{name}.csv"
        rows = read_table(csv_path) if csv_path.exists() else []
        kinds = [(c.name, c.kind) for c in table.cols]
        db.executemany(
            f'INSERT INTO "{name}" VALUES ({", ".join("?" * len(kinds))})',
            [tuple(_value(k, r[c]) for c, k in kinds) for r in rows],
        )
    db.executescript(VIEWS)
    db.commit()
    return db


def _plain(v):
    return int(v) if isinstance(v, float) and v.is_integer() else v


def q(db: sqlite3.Connection, sql: str, *args) -> list[dict]:
    """Rows as dicts; whole-number REALs (vote_value 5.0) come back as ints so the JSON reads 5, not 5.0."""
    return [{k: _plain(r[k]) for k in r.keys()} for r in db.execute(sql, args)]


def _list(v: str | None) -> list[str]:
    return v.split(" | ") if v else []


# ---------------------------------------------------------------- JSON
class Site:
    def __init__(self, db: sqlite3.Connection) -> None:
        self.db = db
        self.players = {p["player_id"]: p for p in q(db, "SELECT * FROM players")}
        self.images = {(i["entity_type"], i["entity_id"]): i["path"] for i in q(db, "SELECT * FROM images")}
        self.seasons = q(db, "SELECT * FROM seasons ORDER BY season")
        self.files: dict[str, object] = {}

    def player_ref(self, pid: str | None) -> dict | None:
        if pid is None:
            return None
        p = self.players[pid]
        return {"player_id": pid, "name": p["full_name"], "position": p["position"]}

    def starters(self, table: str, game_id: int, side: str) -> list[dict]:
        rows = q(self.db, f"SELECT slot, player_id, points FROM {table} WHERE game_id = ? AND side = ?", game_id, side)
        rows.sort(key=lambda r: SLOT_ORDER[r["slot"]])
        return [{"slot": r["slot"], "points": r["points"], "player": self.player_ref(r["player_id"])} for r in rows]

    # -------------------------------------------------- league-wide
    def index(self) -> None:
        franchises = q(self.db, "SELECT * FROM franchises ORDER BY franchise_id")
        for f in franchises:
            f["logo"] = self.images.get(("team", f["franchise_id"]))
        self.files["index.json"] = {
            "seasons": [s["season"] for s in self.seasons],
            "current_season": self.seasons[-1]["season"],
            "playoff_seasons": [
                r["season"] for r in q(self.db, "SELECT DISTINCT season FROM playoff_games ORDER BY season")
            ],
            "transaction_seasons": [
                r["season"] for r in q(self.db, "SELECT DISTINCT season FROM transactions ORDER BY season")
            ],
            "franchises": franchises,
            "slots": list(SLOTS),
            "playoff_types": {str(k): v for k, v in sorted(PLAYOFF_TYPES.items())},
            "images": {k[1]: v for k, v in sorted(self.images.items()) if k[0] == "ui"},
        }

    def owners(self) -> None:
        tenure = defaultdict(list)
        for t in q(self.db, "SELECT * FROM owner_tenure ORDER BY start_season, start_week, franchise_id"):
            tenure[t.pop("owner_id")].append(t)
        self.files["owners.json"] = [
            {**o, "tenure": tenure[o["owner_id"]], "totals": self.owner_totals.get(o["owner_id"])}
            for o in q(self.db, "SELECT * FROM owners ORDER BY owner_id")
        ]

    def aggregates(self) -> None:
        ooty: dict[int, list[str]] = defaultdict(list)
        for a in self.files["awards.json"]:
            if a["award"] == "OOTY":
                won = set(a["winners"])
                ooty[a["season"]] = sorted(n["owner_id"] for n in a["nominees"] if n["nominee"] in won)
        self.team_totals, self.owner_totals = aggregates.build(
            q(self.db, "SELECT * FROM v_team_games"),
            self.matchups,
            self.division_winners,
            {s["season"]: s["reg_season_weeks"] for s in self.seasons},
            q(self.db, "SELECT * FROM owner_tenure"),
            ooty,
        )

    def awards(self) -> None:
        groups: dict[tuple[int, str], list[dict]] = defaultdict(list)
        for v in q(self.db, "SELECT * FROM award_votes ORDER BY season, award, vote_id"):
            groups[(v.pop("season"), v.pop("award"))].append(v)
        self.files["awards.json"] = [
            {"season": s, "award": a, **derived.award_results(s, a, votes), "votes": votes}
            for (s, a), votes in groups.items()
        ]

    # -------------------------------------------------- seasons, box scores, playoffs
    def season(self, s: dict) -> None:
        year = s["season"]
        teams = q(self.db, "SELECT franchise_id, team_name, division FROM franchise_seasons WHERE season = ? "
                           "ORDER BY franchise_id", year)  # fmt: skip
        owners = defaultdict(list)
        for o in q(
            self.db, "SELECT owner_id, franchise_id FROM v_owner_weeks WHERE season = ? ORDER BY owner_id", year
        ):
            owners[o["franchise_id"]].append(o["owner_id"])
        for t in teams:
            t["owner_ids"] = owners[t["franchise_id"]]
        games = q(self.db, "SELECT game_id, week, away_franchise, home_franchise, home_bonus, away_final, home_final, "
                           "away_raw, home_raw, winner FROM v_game_results WHERE season = ? ORDER BY week, game_id",
                  year)  # fmt: skip
        table = q(self.db, "SELECT * FROM v_standings WHERE season = ? ORDER BY franchise_id", year)
        for r in table:
            del r["season"]
        seeding = self.seeding(year, teams, table)
        complete = len(games) == s["reg_season_weeks"] * s["num_teams"] // 2
        if complete and s["div_a_name"]:
            self.division_winners[year] = sorted(r["franchise_id"] for r in table if r["division_rank"] == 1)
        weeks_played = sorted({g["week"] for g in games})
        self.files[f"seasons/{year}.json"] = {
            **s,
            "divisions": {d: s[f"div_{d}_name"] for d in ("a", "b")},
            "teams": teams,
            "weeks_played": weeks_played,
            "complete": complete,
            "standings": table,
            "seeding": seeding,
            "champion": self.champion.get(year),
            "schedule": games,
        }
        for week in weeks_played:
            out = []
            for g in (g for g in games if g["week"] == week):
                out.append({
                    "game_id": g["game_id"],
                    "winner": g["winner"],
                    "away": {"franchise_id": g["away_franchise"], "final": g["away_final"], "raw": g["away_raw"],
                             "starters": self.starters("starts", g["game_id"], "away")},
                    "home": {"franchise_id": g["home_franchise"], "final": g["home_final"], "raw": g["home_raw"],
                             "bonus": g["home_bonus"], "starters": self.starters("starts", g["game_id"], "home")},
                })  # fmt: skip
            self.files[f"boxscores/{year}-{week:02d}.json"] = {"season": year, "week": week, "games": out}

    def seeding(self, year: int, teams: list[dict], table: list[dict]) -> dict:
        """Adds division_rank and seed to each standings row and sorts the table by seed.

        From 2019 (Constitution Amendment 3): seeds are the recorded playoff seeds when the season has playoffs, else
        computed (build/standings.py); the computation is checked against the recorded ones (`computed_matches`).
        Before 2019 the league used ESPN's default tiebreaker (Kasey, 2026-12-04), which isn't reimplemented: seeds
        are the recorded ones and a division's ranks follow its teams' seed order."""
        divisions = {t["franchise_id"]: t["division"] for t in teams}
        recorded = {}
        for g in q(self.db, "SELECT * FROM playoff_games WHERE season = ? AND type_code NOT IN (0, 8)", year):
            for side in ("away", "home"):
                recorded[g[f"{side}_side"]] = g[f"{side}_seed"]
        out = {"source": "recorded" if recorded else "computed", "computed_matches": None, "tiebreakers": [],
               "rule": "constitution" if year >= standings.AMENDMENT_3 else "espn-default", "error": None}  # fmt: skip
        division_rank, computed = {}, {}
        if year < standings.AMENDMENT_3:
            if not recorded:
                raise standings.TiebreakError(f"{year}: no recorded seeds and ESPN's default tiebreaker isn't coded")
            by_div: dict = defaultdict(list)
            for code in sorted(recorded, key=recorded.get):
                by_div[divisions[code]].append(code)
            division_rank = {c: i + 1 for codes in by_div.values() for i, c in enumerate(codes)}
        else:
            st = standings.build(year, q(self.db, "SELECT * FROM v_team_games WHERE season = ?", year), divisions)
            try:
                division_rank = {t.code: i + 1 for ts in st.divisions().values() for i, t in enumerate(ts)}
                computed = {t.code: i + 1 for i, t in enumerate(st.seeds())}
            except standings.TiebreakError as e:
                out["error"] = str(e)
            if recorded and computed:
                out["computed_matches"] = all(computed[c] == n for c, n in recorded.items())
            if computed and (not recorded or out["computed_matches"]):
                out["tiebreakers"] = st.notes
        seeds = recorded or computed
        for r in table:
            r["division_rank"] = division_rank.get(r["franchise_id"])
            r["seed"] = seeds.get(r["franchise_id"])
        table.sort(key=lambda r: (r["seed"] is None, r["seed"] or 0, r["franchise_id"]))
        return out

    def playoffs(self, year: int) -> None:
        games = q(self.db, "SELECT * FROM playoff_games WHERE season = ? ORDER BY week, game_id", year)
        if not games:
            return
        out = []
        for g in games:
            sides = {}
            for side in ("away", "home"):
                st = self.starters("playoff_starts", g["game_id"], side)
                sides[side] = {"side": g[f"{side}_side"], "seed": g[f"{side}_seed"], "final": g[f"{side}_final"],
                               "raw": sum(x["points"] for x in st), "starters": st}  # fmt: skip
            sides["home"]["hfa"] = g["hfa_adjustment"]
            out.append({"game_id": g["game_id"], "week": g["week"], "type_code": g["type_code"],
                        "type": PLAYOFF_TYPES[g["type_code"]], "exhibition": g["type_code"] in derived.EXHIBITION,
                        **sides})  # fmt: skip
        results = derived.matchups(games)
        self.matchups[year] = results
        for m in results:
            m["type"] = PLAYOFF_TYPES[m["type_code"]]
            if m["type_code"] == 1:
                self.champion[year] = m["winner"]
        self.files[f"playoffs/{year}.json"] = {"season": year, "games": out, "matchups": results}

    # -------------------------------------------------- players, teams, starts, transactions
    def starts_by_season(self) -> None:
        rows = q(self.db, "SELECT * FROM v_starts ORDER BY season, kind DESC, week, game_id, side, slot")
        by_year = defaultdict(list)
        self.by_player = defaultdict(list)
        for r in rows:
            r["slot_order"] = SLOT_ORDER[r["slot"]]
            by_year[r["season"]].append(r)
            if r["player_id"] is not None:
                self.by_player[r["player_id"]].append({k: v for k, v in r.items() if k != "player_id"})
        for year, rs in by_year.items():
            rs.sort(key=lambda r: (r["kind"] != "reg", r["week"], r["game_id"], r["side"], r["slot_order"]))
            self.files[f"starts/{year}.json"] = [{k: v for k, v in r.items() if k != "slot_order"} for r in rs]

    def player_tables(self) -> None:
        """player_stats/{scope}.json (the Player_Index Scoring tabs) + per-player slices, bests and badges."""
        rows = q(self.db, "SELECT * FROM v_starts")
        position = {pid: p["position"] for pid, p in self.players.items()}
        self.stats = players.stats(rows, position)
        self.bests = players.bests(rows)
        self.badges = aggregates.player_badges(self.files["awards.json"], rows, self.champion)
        for scope in players.SCOPES:
            pids = sorted(self.stats[scope]["all"], key=lambda p: (self.stats[scope]["all"][p]["rank"], p))
            self.files[f"player_stats/{scope}.json"] = [
                {**self.player_ref(pid), **players.player_view(self.stats, pid)[scope]} for pid in pids
            ]

    def players_files(self) -> None:
        votes = defaultdict(list)
        for v in q(self.db, "SELECT season, award, vote_value, blurb, player_id FROM award_votes "
                            "WHERE player_id IS NOT NULL ORDER BY season, award, vote_id"):  # fmt: skip
            votes[v.pop("player_id")].append(v)
        aliases = defaultdict(list)
        for a in q(self.db, "SELECT DISTINCT player_id, alias FROM player_aliases ORDER BY player_id, alias"):
            aliases[a["player_id"]].append(a["alias"])
        # game_id -> winning side id: regular-season games, and every leg of a playoff matchup (a two-week game is
        # won on the total). None for an exhibition tie.
        winner = {g["game_id"]: g["winner"] for g in q(self.db, "SELECT game_id, winner FROM v_game_results")}
        post_winner = {gid: m["winner"] for ms in self.matchups.values() for m in ms for gid in m["game_ids"]}
        index = []
        for pid, p in sorted(self.players.items()):
            starts = sorted(self.by_player.get(pid, []), key=lambda r: (r["season"], r["kind"] != "reg", r["week"]))
            for r in starts:
                r.pop("slot_order", None)
                w = (winner if r["kind"] == "reg" else post_winner).get(r["game_id"])
                r["won"] = None if w is None else int(w == r["team"])
            reg = [r for r in starts if r["kind"] == "reg"]
            record = {"wins": sum(r["won"] for r in reg), "losses": sum(1 - r["won"] for r in reg)}
            seasons = sorted({r["season"] for r in starts})
            view = players.player_view(self.stats, pid)
            card = {"player_id": pid, "name": p["full_name"], "position": p["position"], "espn_id": p["espn_id"],
                    "image": self.images.get(("player", pid)), "first_season": seasons[0] if seasons else None,
                    "last_season": seasons[-1] if seasons else None,
                    "totals": {scope: view[scope]["all"] for scope in players.SCOPES}}  # fmt: skip
            index.append(card)
            self.files[f"players/{pid}.json"] = {**card, "aliases": aliases[pid], "award_votes": votes[pid],
                                                 "awards": self.badges.get(pid, []), "bests": self.bests.get(pid),
                                                 "record": record, "stats": view, "starts": starts}  # fmt: skip
        self.files["players/index.json"] = index

    def teams(self) -> None:
        position = {pid: p["position"] for pid, p in self.players.items()}
        reg_starts = defaultdict(list)
        for s in q(self.db, "SELECT * FROM v_starts WHERE kind = 'reg' AND player_id IS NOT NULL"):
            reg_starts[s["team"]].append(s)
        # Cash balance, as the legacy team page computed it (teamprofile script.js:143 getBudget): over every
        # transaction, + the cash the other party gives, - the cash this franchise gives.
        budget: dict[str, int] = defaultdict(int)
        for t in q(self.db, "SELECT * FROM transactions"):
            a, b = t["party_a_cash"] or 0, t["party_b_cash"] or 0
            budget[t["party_a"]] += b - a
            budget[t["party_b"]] += a - b
        for f in q(self.db, "SELECT * FROM franchises ORDER BY franchise_id"):
            code = f["franchise_id"]
            # The legacy team Scoring tab: each player's regular-season stats for this franchise, all-time and per
            # season, ranked among this franchise's players (build/players.py ranking).
            roster = players.stats(reg_starts[code], position)["reg"]
            self.files[f"teams/{code}.json"] = {
                **f,
                "logo": self.images.get(("team", code)),
                "totals": {**self.team_totals.get(code, {}), "budget": budget[code]},
                "players": [
                    {
                        "player_id": pid,
                        "name": self.players[pid]["full_name"],
                        "position": position[pid],
                        "all": row,
                        "seasons": {str(y): rows[pid] for y, rows in roster["seasons"].items() if pid in rows},
                    }
                    for pid, row in sorted(roster["all"].items(), key=lambda kv: (kv[1]["rank"], kv[0]))
                ],  # fmt: skip
                "seasons": q(
                    self.db,
                    "SELECT fs.season, fs.team_name, fs.division, st.wins, st.losses, st.pf, st.pa, "
                    "st.pf_raw, st.pa_raw FROM franchise_seasons fs LEFT JOIN v_standings st "
                    "ON st.season = fs.season AND st.franchise_id = fs.franchise_id "
                    "WHERE fs.franchise_id = ? ORDER BY fs.season",
                    code,
                ),  # fmt: skip
                "owners": q(
                    self.db,
                    "SELECT owner_id, start_season, start_week, end_season, end_week FROM "
                    "owner_tenure WHERE franchise_id = ? ORDER BY start_season, start_week, owner_id",
                    code,
                ),  # fmt: skip
                "playoff_games": q(
                    self.db,
                    "SELECT game_id, season, week, type_code FROM playoff_games "
                    "WHERE away_side = ? OR home_side = ? ORDER BY season, week, game_id",
                    code,
                    code,
                ),  # fmt: skip
            }

    def overview(self) -> None:
        """overview/{year}.json: the Overview page's player panels. `top_scorers` = the season's top regular-season
        player-team pairs, as the legacy list ranked them (overview script.js:1257 insertTopScorers: each player's
        points for each team he started for, ranked by points, tied points sharing a rank): every pair through rank
        20 (ties included; the legacy list stopped after 20 rows). `players` = name, position and season line (all
        teams) for those players and every award nominee who is a player (MVP, Baker, Cutler, Rookie), with the teams
        he started for that season (Kasey, 2026-12-05: pairs show who was most valuable to his team)."""
        teams: dict[tuple[int, str], list[str]] = defaultdict(list)
        pairs: dict[int, list[dict]] = defaultdict(list)
        sql = ("SELECT season, player_id, team, MIN(week) AS first, SUM(points) AS points, COUNT(*) AS starts "
               "FROM v_starts WHERE kind = 'reg' AND player_id IS NOT NULL GROUP BY season, player_id, team "
               "ORDER BY first, team")  # fmt: skip
        for r in q(self.db, sql):
            teams[(r["season"], r["player_id"])].append(r["team"])
            pairs[r["season"]].append({"player_id": r["player_id"], "team": r["team"], "points": r["points"],
                                       "starts": r["starts"], "avg": round(r["points"] / r["starts"], 2)})  # fmt: skip
        nominees: dict[int, set[str]] = defaultdict(set)
        for a in self.files["awards.json"]:
            if a["award"] in ("MVP", "BAKER", "CUTLER", "ROOKIE"):
                nominees[a["season"]] |= {n["player_id"] for n in a["nominees"] if n["player_id"]}
        for s in self.seasons:
            year = s["season"]
            rows = self.stats["reg"]["seasons"].get(year, {})
            ranked = sorted(pairs[year], key=lambda r: (-r["points"], r["player_id"], r["team"]))
            top = []
            for i, r in enumerate(ranked):
                r["rank"] = top[-1]["rank"] if top and top[-1]["points"] == r["points"] else i + 1
                if r["rank"] > 20:
                    break
                top.append(r)
            players_out = {}
            for pid in sorted({*(r["player_id"] for r in top), *nominees[year]}):
                ref = self.player_ref(pid)
                players_out[pid] = {"name": ref["name"], "position": ref["position"], **rows.get(pid, {}),
                                    "teams": teams[(year, pid)]}  # fmt: skip
            self.files[f"overview/{year}.json"] = {"season": year, "top_scorers": top, "players": players_out}

    def transactions(self) -> None:
        """transactions/{year}.json: the year's ledger rows (the Draft Log), plus what the transactions page shows next
        to them: the year's teams, each franchise's budget on January 1 (after that year's deposit; the legacy Draft
        Log's "Starting Cash", draft-log script.js:290) and at the end of the year, and the regular-season points each
        player in the year's rows scored for each franchise that season (the Draft Log's Points column)."""
        rows = q(self.db, "SELECT * FROM transactions ORDER BY season, week, transaction_id")
        codes = {f["franchise_id"] for f in q(self.db, "SELECT franchise_id FROM franchises")}
        balance: dict[str, int] = defaultdict(int)
        by_year = defaultdict(list)
        start: dict[int, dict[str, int]] = {}
        end: dict[int, dict[str, int]] = {}
        for t in rows:
            year = t["season"]
            if year not in start and t["week"] >= 0:
                start[year] = dict(balance)
            a, b = t["party_a_cash"] or 0, t["party_b_cash"] or 0
            balance[t["party_a"]] += b - a
            balance[t["party_b"]] += a - b
            end[year] = dict(balance)
            for side in ("a", "b"):
                t[f"party_{side}_players"] = _list(t[f"party_{side}_players"])
                t[f"party_{side}_picks"] = _list(t[f"party_{side}_picks"])
            by_year[t.pop("season")].append(t)
        points: dict[int, dict[str, dict[str, int]]] = defaultdict(lambda: defaultdict(dict))
        for r in q(self.db, "SELECT season, team, player_id, SUM(points) AS points FROM v_starts WHERE kind = 'reg' "
                            "AND player_id IS NOT NULL GROUP BY season, team, player_id"):  # fmt: skip
            points[r["season"]][r["team"]][r["player_id"]] = r["points"]
        for year, ts in by_year.items():
            teams = q(self.db, "SELECT franchise_id, team_name FROM franchise_seasons WHERE season = ? "
                               "ORDER BY franchise_id", year)  # fmt: skip
            named = {p for t in ts for side in ("a", "b") for p in t[f"party_{side}_players"]}
            self.files[f"transactions/{year}.json"] = {
                "season": year,
                "transactions": ts,
                "teams": teams,
                "budgets": {
                    c: {"start": start.get(year, end[year]).get(c, 0), "end": end[year].get(c, 0)}
                    for c in sorted(codes)
                    if c in {t["franchise_id"] for t in teams}
                },
                "points": {
                    c: {p: v for p, v in sorted(ps.items()) if p in named} for c, ps in sorted(points[year].items())
                },
            }

    def build(self) -> dict[str, object]:
        self.index()
        self.awards()
        self.champion: dict[int, str | None] = {}
        self.matchups: dict[int, list[dict]] = {}
        self.division_winners: dict[int, list[str]] = {}
        for s in self.seasons:
            self.playoffs(s["season"])
            self.season(s)
        self.aggregates()
        self.owners()
        self.starts_by_season()
        self.player_tables()
        self.players_files()
        self.teams()
        self.transactions()
        self.overview()
        self.files.update(content.build())  # Home (content/home.md)
        return dict(sorted(self.files.items()))


def dumps(obj) -> str:
    return json.dumps(obj, sort_keys=True, ensure_ascii=False, separators=(",", ":")) + "\n"


ASSET_REF = re.compile(r'((?:href|src)="(?:css|js)/[\w.-]+\.(?:css|js))"|(from "\./[\w.-]+\.js)"')


def bust_cache(out: Path) -> str:
    """Stamp every local CSS/JS reference in dist/ with `?v=<hash of all site CSS and JS>`.

    GitHub Pages serves files with a 10-minute cache, so without this a browser can pair a new page with an old
    stylesheet or module for up to 10 minutes after a deploy. One version for the whole site: any CSS/JS change gives
    every reference a new URL (including module imports, which a per-file hash would miss). Returns the version."""
    assets = sorted([*out.glob("css/*.css"), *out.glob("js/*.js")])
    version = hashlib.sha256(b"".join(a.read_bytes() for a in assets)).hexdigest()[:10]
    for path in [*out.glob("*.html"), *out.glob("js/*.js")]:
        text = path.read_text(encoding="utf-8")
        stamped = ASSET_REF.sub(lambda m: f'{m.group(1) or m.group(2)}?v={version}"', text)
        path.write_text(stamped, encoding="utf-8", newline="\n")
    return version


def write(files: dict[str, object], out: Path) -> None:
    """dist/ = site/ (static front end, CSS/JS references cache-busted) + data/ (generated JSON). Rebuilt from scratch
    every time."""
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(SITE, out)
    bust_cache(out)
    for rel, obj in files.items():
        path = out / "data" / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(dumps(obj), encoding="utf-8", newline="\n")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--data", type=Path, default=DATA)
    ap.add_argument("--out", type=Path, default=DIST)
    ap.add_argument("--feed", type=Path, default=feed.FEED_DIR, help="the unpacked `feed` branch (build/feed.py)")
    args = ap.parse_args(argv)
    db = load_db(args.data, OUT_DB)
    files = Site(db).build()
    feed_files, feed_xml = feed.build(args.feed)  # the LOB Feed: the bot's `feed` branch, if deploy.yml unpacked it
    files.update(feed_files)
    write(files, args.out)
    (args.out / "feed.xml").write_text(feed_xml, encoding="utf-8", newline="\n")
    size = sum(p.stat().st_size for p in (args.out / "data").rglob("*.json"))
    print(f"build: {len(files)} JSON files ({size / 1e6:.1f} MB) -> {args.out / 'data'}; SQLite -> {OUT_DB}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
