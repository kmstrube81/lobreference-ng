"""Phase 2e: playoff and exhibition games from the workbook side panels (decisions §6).

  2024  semifinals, Becker Bowl XIV, Pro Bowl, Futures Game (DATA_Boxscore_Playoffs stops at 2023), plus the
        fifth-, seventh- and third-place games from the saved ESPN pull of weeks 15–16 (not in the panels); the
        panel games are checked against that pull and take ESPN's slots
  2025+ Pro Bowl, Futures Game (not on ESPN; the playoffs come from ESPN in ingest/recent_seasons.py), for every
        season whose sheet has the panels: a newly uploaded workbook (inbox, Phase 5b) adds them once they're filled in

Run by `python -m ingest.drive`: 2024 straight after the Drive tables, 2025 from recent_seasons right after that
season's ESPN playoffs, so `playoff_games.game_id` stays in date order. Panels are found by their title cell, not by
row number (layout: docs/data-audit.md §2; each side lists player | points, the Pro Bowl / Futures panels also a
team and a POSITION label):

  "Semifinals Playoff Game" / "BECKER BOWL … CHAMPIONSHIP" (column AP)   "(seed) Team | final" for away then home;
      under "Individual Results" a "Team | final" row, then the starters; a "Homefield | n" row on the home side is
      the playoff HFA. The panels have no slot labels: slots are assigned from each player's position (`_slots`).
  "PRO BOWL GAME" (AO) / "FUTURES GAME" (AY)   final scores, then the labelled lineups. Pro Bowl labels are wrong
      (Kasey, 2026-12-03): the second "RB" row is a FLEX and the FLEX WR is the WR/TE slot. The Futures Game has 8
      starters, no D/ST: stored as an empty DST slot (Kasey, 2026-12-03).

Every side's starters (+ HFA) must add up to the panel's final, or the import stops. The 2024 "Semi-Finals/Becker
Bowl Total Scoring" panel is cross-checked against the two game panels; differences go to
docs/reconciliation/workbook-playoffs.md.

Exhibition sides follow Drive's Pro Bowl rows (2015–2023): Boneheads away, Knuckleheads home, seed 1 for the
division of the overall #1 playoff seed (true in all 8 Drive seasons). Futures Game: Expansionists away (listed
first, as the away side is in every other panel), Originalists home, no seeds.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from ingest import espn
from ingest.common import RAW, ROOT, norm
from ingest.workbook import _col_letter
from ingest.workbook_awards import Panels, _num, _text

PANELS = {2024: ("playoffs", "exhibitions")}  # from 2025 on: ("exhibitions",) once the sheet has the panels
FIRST_EXHIBITIONS_ONLY = 2025
RECON = ROOT / "docs" / "reconciliation" / "workbook-playoffs.md"
AM, AO, AP, AQ, AR, AS, AT, AU = 38, 40, 41, 42, 43, 44, 45, 46
AW, AX, AY, AZ, BA, BB, BC, BD, BE = 48, 49, 50, 51, 52, 53, 54, 55, 56
PRO_BOWL_WEEK, FUTURES_WEEK = 17, 18
SOURCE_NAME = {"espn": "ESPN", "workbook": "the workbook"}
SEED_TEAM_RE = re.compile(r"^\((\d)\)\s*(.+)$")
STOP = {"", "Homefield", "Did Not Play"}
PRO_BOWL_LABELS = ("QB", "RB", "RB", "WR", "TE", "FLEX", "FLEX", "DEF", "K")
FUTURES_LABELS = ({"QB"}, {"RB"}, {"WR"}, {"WR", "WR/TE"}, {"TE"}, {"FLEX"}, {"FLEX"}, {"K"})
FUTURES_SLOTS = ("QB", "RB", "WR", "WRTE", "TE", "FLEX1", "FLEX2", "K")


class PlayoffPanelError(RuntimeError):
    pass


class PlayoffPanels:
    def __init__(self, tables: dict[str, list[dict]], note, team_name) -> None:
        self.tables, self.note, self.team_name = tables, note, team_name
        self.panels = Panels(tables["players"], tables["owners"], tables["owner_tenure"])
        self.position = {p["player_id"]: p["position"] for p in tables["players"]}
        self.checks: list[str] = []
        self.espn_checks: list[str] = []

    # ------------------------------------------------------------ helpers
    def _cell(self, season: int, r: int, c: int):
        return self.panels.cell(season, r, c)

    def _find(self, season: int, col: int, pred) -> list[int]:
        return [r for r, row in enumerate(self.panels.grid(season)) if pred(_text(self._cell(season, r, col)))]

    def _ref(self, season: int, r: int, c: int) -> str:
        return f"{season}!{_col_letter(c)}{r + 1}"

    def _franchise(self, season: int, name: str, where: str) -> str:
        hits = [f["franchise_id"] for f in self.tables["franchise_seasons"]
                if f["season"] == season and norm(self.team_name(f["franchise_id"], season)) == norm(name)]  # fmt: skip
        if len(hits) != 1:
            raise PlayoffPanelError(f"{where}: team {name!r} matches {hits}")
        return hits[0]

    def _lineup(
        self, season: int, r0: int, name_col: int, pts_col: int, label_col: int | None = None
    ) -> tuple[list[dict], int]:
        """Rows from r0 down to the first blank / "Homefield" / "Did Not Play" name."""
        out, r = [], r0
        while (name := _text(self._cell(season, r, name_col))) not in STOP:
            pts = _num(self._cell(season, r, pts_col))
            where = self._ref(season, r, pts_col)
            if pts is None or not float(pts).is_integer():
                raise PlayoffPanelError(f"{where}: {name!r} has points {self._cell(season, r, pts_col)!r}")
            pid = self.panels.player(name, self._ref(season, r, name_col))
            label = _text(self._cell(season, r, label_col)) if label_col is not None else None
            out.append({"player_id": pid, "points": int(pts), "source_ref": where, "label": label})
            r += 1
        hfa = 0
        if name == "Homefield":
            hfa = int(_num(self._cell(season, r, pts_col)))
        return out, hfa

    def _slots(self, lineup: list[dict], where: str) -> list[dict]:
        """Unlabelled panel: the first QB/RB/WR/TE/DST/K fills its own slot; further RB/WR/TE fill WRTE (WR/TE only)
        and FLEX1, FLEX2 in panel order. Storage convention only (no stat depends on which WR sits at WR vs WRTE)."""
        free = ["WRTE", "FLEX1", "FLEX2"]
        taken: set[str] = set()
        for s in lineup:
            pos = self.position[s["player_id"]]
            slot = pos
            if slot in taken:
                slot = next((f for f in free if pos in ("WR", "TE") or f != "WRTE"), None)
                if slot is None or pos not in ("RB", "WR", "TE"):
                    raise PlayoffPanelError(f"{where}: no slot left for {s['player_id']} ({pos})")
                free.remove(slot)
            taken.add(slot)
            s["slot"] = slot
        return lineup

    def _add_game(self, g: dict, sides: dict[str, list[dict]], where: str, source: str = "workbook") -> None:
        g["game_id"] = max(x["game_id"] for x in self.tables["playoff_games"]) + 1
        for side, lineup in sides.items():
            total = sum(s["points"] for s in lineup) + (g["hfa_adjustment"] if side == "home" else 0)
            if total != g[f"{side}_final"]:
                raise PlayoffPanelError(f"{where}: {side} starters add up to {total}, final is {g[f'{side}_final']}")
            slots = [s["slot"] for s in lineup]
            if len(slots) != len(set(slots)):
                raise PlayoffPanelError(f"{where}: {side} repeats a slot {slots}")
            for s in lineup:
                self.tables["playoff_starts"].append({"game_id": g["game_id"], "side": side, "slot": s["slot"],
                                                      "player_id": s["player_id"], "points": s["points"],
                                                      "source_ref": s["source_ref"]})  # fmt: skip
        self.tables["playoff_games"].append({**g, "source": source})
        self.note(f"{g['season']} wk {g['week']} type {g['type_code']}: {g['away_side']} {g['away_final']} at "
                  f"{g['home_side']} {g['home_final']} from {SOURCE_NAME[source]} ({where})")  # fmt: skip

    # ------------------------------------------------------------ playoffs (2024)
    def playoffs(self, season: int) -> None:
        rows = self._find(season, AP, lambda t: t == "Semifinals Playoff Game")
        rows += self._find(season, AP, lambda t: t.startswith("BECKER BOWL") and t.endswith("CHAMPIONSHIP"))
        if len(rows) != 3:
            raise PlayoffPanelError(f"{season}: expected 2 semifinal panels and a Becker Bowl, found rows {rows}")
        week1 = max(s["reg_season_weeks"] for s in self.tables["seasons"] if s["season"] == season) + 1
        seeds: dict[str, int] = {}
        games = {}
        pending: list[tuple[dict, dict, str, str]] = []  # (game, sides, where, source), added in week order
        for i, r0 in enumerate(rows):
            where = self._ref(season, r0, AP)
            head = [r for r in range(r0 + 1, r0 + 5) if SEED_TEAM_RE.match(_text(self._cell(season, r, AO)))]
            if len(head) != 2:
                raise PlayoffPanelError(f"{where}: expected '(seed) Team' rows for both sides")
            g = {"season": season, "week": week1 + (i == 2), "type_code": 1 if i == 2 else 2}
            for side, r in zip(("away", "home"), head, strict=True):
                seed, name = SEED_TEAM_RE.match(_text(self._cell(season, r, AO))).groups()
                code = self._franchise(season, name, self._ref(season, r, AO))
                if seeds.setdefault(code, int(seed)) != int(seed):
                    raise PlayoffPanelError(f"{where}: {code} seed {seed}, earlier {seeds[code]}")
                g.update({f"{side}_side": code, f"{side}_seed": int(seed),
                          f"{side}_final": int(_num(self._cell(season, r, AR)))})  # fmt: skip
            ir = next(
                r for r in range(head[1], head[1] + 6) if _text(self._cell(season, r, AM)) == "Individual Results"
            )
            sides, hfa = {}, {}
            for side, (nc, pc) in (("away", (AM, AO)), ("home", (AQ, AS))):
                team = _text(self._cell(season, ir + 1, nc))
                if self._franchise(season, team, self._ref(season, ir + 1, nc)) != g[f"{side}_side"]:
                    raise PlayoffPanelError(f"{where}: Individual Results {team!r} is not the {side} side")
                lineup, hfa[side] = self._lineup(season, ir + 2, nc, pc)
                sides[side] = self._slots(lineup, where)
            if hfa["away"]:
                raise PlayoffPanelError(f"{where}: Homefield on the away side")
            g["hfa_adjustment"] = hfa["home"]
            if g["home_seed"] > g["away_seed"]:
                raise PlayoffPanelError(f"{where}: home seed {g['home_seed']} is lower than away {g['away_seed']}")
            pending.append((g, sides, where, "workbook"))
            games[g["type_code"], g["away_side"], g["home_side"]] = (g, sides)
        self._cross_check(season, games)
        pending += self._espn_playoffs(season, week1, pending)
        for g, sides, where, source in sorted(pending, key=lambda p: p[0]["week"]):  # stable: panels first
            self._add_game(g, sides, where, source)

    def _espn_playoffs(self, season: int, week1: int, panel_games: list[tuple], espn_dir: Path | None = None) -> list:
        """The saved ESPN pull of the playoff weeks (2024 weeks 15–16, run by Kasey 2026-12-04): the games the panels
        don't have (consolation ladder, third place) come from ESPN; the panel games are checked against it and take
        ESPN's slots when the players and points are the same (the panels have no slot labels)."""
        from ingest.recent_seasons import playoff_type

        espn_dir = espn_dir or RAW / "espn" / str(season)
        if not (espn_dir / "season.json").exists():
            return []
        data = json.loads((espn_dir / "season.json").read_text(encoding="utf-8"))
        seeds = {espn.FRANCHISE[t["id"]]: t["playoffSeed"] for t in data["teams"]}
        by_espn = {p["espn_id"]: p["player_id"] for p in self.tables["players"] if p["espn_id"] is not None}
        panel = {(g["week"], g["away_side"], g["home_side"]): (g, sides) for g, sides, _, _ in panel_games}
        matched, out = set(), []
        for r in sorted(espn.parse_schedule(data), key=lambda r: (r["period"], r["espn_id"])):
            week = r["period"]
            if week < week1:
                continue
            if not r["decided"]:
                raise PlayoffPanelError(f"{season} wk {week}: ESPN game not final")
            sides = (r["away_franchise"], r["home_franchise"])
            typ = playoff_type(r["tier"], week, week1, (seeds[sides[0]], seeds[sides[1]]))
            if typ is None:
                self.note(f"{season} wk {week} {sides[0]} at {sides[1]}: week-16 consolation game, not stored")
                continue
            path = espn_dir / f"week-{week:02d}.json"
            rows = espn.parse_lineups(json.loads(path.read_text(encoding="utf-8")), week)
            lineups = {}
            for side, code in zip(("away", "home"), sides, strict=True):
                lineups[side] = []
                for x in rows:
                    if x["franchise_id"] != code:
                        continue
                    if not float(x["points"]).is_integer():
                        raise PlayoffPanelError(f"{season} wk {week} {x['full_name']}: fractional points")
                    pid = None if x["espn_player_id"] is None else by_espn[x["espn_player_id"]]
                    ref = None if pid is None else str(x["espn_player_id"])
                    lineups[side].append({"slot": x["slot"], "player_id": pid, "points": int(x["points"]),
                                          "source_ref": ref})  # fmt: skip
            where = f"ESPN {season} wk {week} {sides[0]} at {sides[1]}"
            key = (week, *sides)
            if key in panel:
                matched.add(key)
                self._compare(panel[key], r, lineups, seeds, typ, where)
                continue
            if r["tier"] == "WINNERS_BRACKET":
                raise PlayoffPanelError(f"{where}: a winners-bracket game with no workbook panel")
            if r["away_adjustment"] or r["home_adjustment"]:
                raise PlayoffPanelError(f"{where}: unexpected adjustment {r}")
            g = {"season": season, "week": week, "type_code": typ, "away_side": sides[0], "home_side": sides[1],
                 "away_seed": seeds[sides[0]], "home_seed": seeds[sides[1]], "hfa_adjustment": 0,
                 "away_final": int(r["away_total"]), "home_final": int(r["home_total"])}  # fmt: skip
            out.append((g, lineups, where, "espn"))
        for key in sorted(set(panel) - matched):
            self.espn_checks.append(f"{season} wk {key[0]} {key[1]} at {key[2]}: workbook panel game not on ESPN")
        return out

    def _compare(self, panel_game: tuple, r: dict, lineups: dict, seeds: dict, typ: int, where: str) -> None:
        g, sides = panel_game
        espn_game = {"type_code": typ, "away_seed": seeds[g["away_side"]], "home_seed": seeds[g["home_side"]],
                     "hfa_adjustment": int(r["home_adjustment"]), "away_final": int(r["away_total"]),
                     "home_final": int(r["home_total"])}  # fmt: skip
        for k, v in espn_game.items():
            if g[k] != v:
                self.espn_checks.append(f"{where}: {k} workbook {g[k]}, ESPN {v}")
        for side, lineup in sides.items():
            mine = {s["player_id"]: s["points"] for s in lineup}
            theirs = {s["player_id"]: s["points"] for s in lineups[side]}
            if mine != theirs:
                for pid in sorted(set(mine) | set(theirs), key=str):
                    if mine.get(pid) != theirs.get(pid):
                        self.espn_checks.append(f"{where} {side} {pid}: workbook {mine.get(pid)!r}, "
                                                f"ESPN {theirs.get(pid)!r}")  # fmt: skip
                continue
            slot = {s["player_id"]: s["slot"] for s in lineups[side]}
            for s in lineup:
                s["slot"] = slot[s["player_id"]]
            self.note(f"{where} {side}: workbook panel matches ESPN; ESPN's slots used")

    def _cross_check(self, season: int, games: dict) -> None:
        """The "Semi-Finals/Becker Bowl Total Scoring" panel: per finalist, each player's Wk 15 / Wk 16 points."""
        rows = self._find(season, AX, lambda t: t == "Semi-Finals/Becker Bowl Total Scoring")
        if len(rows) != 1:
            raise PlayoffPanelError(f"{season}: no Semi-Finals/Becker Bowl Total Scoring panel")
        hr = rows[0] + 3  # team | Wk 15 | Wk 16 | Total, for both finalists
        by_week: dict[tuple[str, int], dict[str, int]] = {}
        for (_typ, away, home), (g, sides) in games.items():
            for side, code in (("away", away), ("home", home)):
                by_week[(code, g["week"])] = {s["player_id"]: s["points"] for s in sides[side]}
        week1 = min(w for _, w in by_week)
        seen: set[tuple[str, str]] = set()
        finalists = {away for (typ, away, _) in games if typ == 1} | {home for (typ, _, home) in games if typ == 1}
        for nc, c15, c16, ct in ((AU, AW, AX, AY), (BA, BC, BD, BE)):
            code = self._franchise(season, _text(self._cell(season, hr, nc)), self._ref(season, hr, nc))
            r = hr + 1
            while (name := _text(self._cell(season, r, nc))) not in STOP:
                pid = self.panels.player(name, self._ref(season, r, nc))
                vals = [_num(self._cell(season, r, c)) for c in (c15, c16, ct)]
                for wk, v, c in ((week1, vals[0], c15), (week1 + 1, vals[1], c16)):
                    game_pts = by_week.get((code, wk), {}).get(pid)
                    if v != game_pts:
                        self.checks.append(f"{season} wk {wk} {code} {self.panels.full[pid]}: total-scoring panel "
                                           f"{v!r}, game panel {game_pts!r} [{self._ref(season, r, c)}]")  # fmt: skip
                if (vals[0] or 0) + (vals[1] or 0) != vals[2]:
                    self.checks.append(f"{season} {code} {self.panels.full[pid]}: total-scoring panel Wk 15 + Wk 16 "
                                       f"= {(vals[0] or 0) + (vals[1] or 0)}, Total {vals[2]!r} "
                                       f"[{self._ref(season, r, ct)}]")  # fmt: skip
                seen.add((code, pid))
                r += 1
        for (code, wk), pts in by_week.items():
            for pid in pts:
                if (code, pid) not in seen and code in finalists:
                    self.checks.append(f"{season} wk {wk} {code} {self.panels.full[pid]}: in the game panel, "
                                       "missing from the total-scoring panel")  # fmt: skip

    # ------------------------------------------------------------ Pro Bowl / Futures Game
    def exhibitions(self, season: int) -> None:
        pb = self._find(season, AO, lambda t: t == "PRO BOWL GAME")
        fg = self._find(season, AY, lambda t: t == "FUTURES GAME")
        if len(pb) != 1 or len(fg) != 1:
            raise PlayoffPanelError(f"{season}: Pro Bowl panels {pb}, Futures Game panels {fg}")
        if not self._finals(season, pb[0], AM, AO) and not self._finals(season, fg[0], AW, AY):
            self.note(f"{season}: Pro Bowl / Futures Game panels have no scores yet; not imported")
            return
        self._pro_bowl(season, pb[0])
        self._futures(season, fg[0])

    def _finals(self, season: int, r0: int, name_col: int, pts_col: int) -> dict[str, int]:
        out = {}
        for r in range(r0 + 1, r0 + 5):
            name = _text(self._cell(season, r, name_col))
            if name in ("Knuckleheads", "Boneheads", "Expansionists", "Originalists"):
                out[name] = int(_num(self._cell(season, r, pts_col)))
        return out

    def _labelled(self, season: int, r0: int, cols: tuple[int, int, int, int], where: str) -> list[dict]:
        """Rows under the "Individual Results" header that follows r0."""
        name_col, pts_col, label_col, team_col = cols
        hr = next(r for r in range(r0, r0 + 10) if _text(self._cell(season, r, label_col)) == "POSITION")
        lineup, hfa = self._lineup(season, hr + 1, name_col, pts_col, label_col)
        if hfa:
            raise PlayoffPanelError(f"{where}: Homefield in an exhibition")
        return lineup

    def _pro_bowl(self, season: int, r0: int) -> None:
        where = self._ref(season, r0, AO)
        finals = self._finals(season, r0, AM, AO)
        sides = {}
        for side, cols in (("home", (AM, AP, AQ, AO)), ("away", (AR, AU, AQ, AT))):  # Knuckleheads | Boneheads
            lineup = self._labelled(season, r0, cols, where)
            labels = tuple(s["label"] for s in lineup)
            if labels != PRO_BOWL_LABELS:
                raise PlayoffPanelError(f"{where}: {side} labels {labels}, expected {PRO_BOWL_LABELS}")
            # Kasey 2026-12-03: 2nd "RB" row = FLEX1; of the two FLEX rows the WR is WRTE, the RB FLEX2.
            flex = {self.position[s["player_id"]]: s for s in lineup[5:7]}
            if set(flex) != {"RB", "WR"}:
                raise PlayoffPanelError(f"{where}: {side} FLEX rows are {sorted(flex)}, expected one RB and one WR")
            for s, slot in zip(lineup, ("QB", "RB", "FLEX1", "WR", "TE", None, None, "DST", "K"), strict=True):
                s["slot"] = slot
            flex["WR"]["slot"], flex["RB"]["slot"] = "WRTE", "FLEX2"
            sides[side] = lineup
        top = min((g for g in self.tables["playoff_games"] if g["season"] == season and g["type_code"] not in (0, 8)),
                  key=lambda g: g["home_seed"])  # fmt: skip
        div = next(f["division"] for f in self.tables["franchise_seasons"]
                   if f["season"] == season and f["franchise_id"] == top["home_side"])  # fmt: skip
        s_row = next(s for s in self.tables["seasons"] if s["season"] == season)
        bone_first = s_row[f"div_{div}_name"] == "Boneheads"
        g = {"season": season, "week": PRO_BOWL_WEEK, "type_code": 0, "away_side": "BONE", "home_side": "KNUCK",
             "away_seed": 1 if bone_first else 2, "home_seed": 2 if bone_first else 1, "hfa_adjustment": 0,
             "away_final": finals["Boneheads"], "home_final": finals["Knuckleheads"]}  # fmt: skip
        self._add_game(g, sides, where)

    def _futures(self, season: int, r0: int) -> None:
        where = self._ref(season, r0, AY)
        finals = self._finals(season, r0, AW, AY)
        sides = {}
        for side, cols in (("away", (AW, AZ, BA, AY)), ("home", (BB, BE, BA, BD))):  # Expansionists | Originalists
            lineup = self._labelled(season, r0, cols, where)
            if len(lineup) != len(FUTURES_SLOTS) or any(
                s["label"] not in ok for s, ok in zip(lineup, FUTURES_LABELS, strict=False)
            ):
                raise PlayoffPanelError(f"{where}: {side} labels {[s['label'] for s in lineup]}")
            for s, slot in zip(lineup, FUTURES_SLOTS, strict=True):
                s["slot"] = slot
            # 8 starters, no D/ST: an empty slot (Kasey 2026-12-03)
            lineup.append({"slot": "DST", "player_id": None, "points": 0, "source_ref": None})
            sides[side] = lineup
        g = {"season": season, "week": FUTURES_WEEK, "type_code": 8, "away_side": "EXP", "home_side": "ORIG",
             "away_seed": None, "home_seed": None, "hfa_adjustment": 0,
             "away_final": finals["Expansionists"], "home_final": finals["Originalists"]}  # fmt: skip
        self._add_game(g, sides, where)

    def write_recon(self) -> None:
        lines = ["# Workbook playoff panels (2024)", "",
                 "*Generated by `python -m ingest.drive` (`ingest/workbook_playoffs.py`); do not hand-edit.* The 2024",
                 "\"Semi-Finals/Becker Bowl Total Scoring\" panel compared with the semifinal and Becker Bowl panels "
                 "(which", "add up to the recorded finals and are the ones imported).", "",
                 f"**{len(self.checks)} differences.**", ""]  # fmt: skip
        lines += [f"- {c}" for c in self.checks]
        lines += ["", "## Panels vs the ESPN pull of weeks 15–16", "",
                  "Each panel game compared with ESPN (finals, seeds, HFA, every starter's points). When a side "
                  "matches, ESPN's", "slots replace the panel-order slots. The consolation games come from ESPN.", "",
                  f"**{len(self.espn_checks)} differences.**", ""]  # fmt: skip
        lines += [f"- {c}" for c in self.espn_checks]
        lines += ["", "## Player names read with a close spelling", ""]
        lines += [f"- {n}" for n in self.panels.notes] or ["- none"]
        RECON.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")

    def parts(self, season: int) -> tuple[str, ...]:
        if season in PANELS or season < FIRST_EXHIBITIONS_ONLY:
            return PANELS.get(season, ())
        titles = ("PRO BOWL GAME", "FUTURES GAME")
        if str(season) in self.panels.wb.sheetnames and (
            self._find(season, AO, lambda t: t in titles) or self._find(season, AY, lambda t: t in titles)
        ):
            return ("exhibitions",)
        self.note(f"{season}: no Pro Bowl / Futures Game panels in the workbook yet")
        return ()

    def run(self, season: int) -> None:
        """Append the season's panel games (no-op for a season whose sheet has no panels yet)."""
        for part in self.parts(season):
            getattr(self, part)(season)
