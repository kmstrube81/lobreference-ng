"""Phase 2c: seasons kept in the Weekly Scoring workbook (2025) -> rows appended to the master tables.

Run by `python -m ingest.drive` (one command rebuilds every master CSV; corrections are applied after this step).
Sources (docs/decisions.md §2 for 2025):

  seasons, franchise_seasons   ESPN season.json settings/teams (home bonus, divisions); team names from the workbook
                               block headers, checked against the lineage (ingest.drive.LINEAGE / current names)
  games                        pairings, home side and recorded finals from ESPN season.json (matchup totalPoints,
                               which include the home bonus); one row per regular-season matchup, weeks 1-14
  starts                       workbook player rows (points as written, source_ref `2025!C45`), player via the
                               workbook aliases (player_aliases.csv, from ingest.aliases); the lineup *slot* isn't in
                               the workbook, so it comes from the ESPN start of the same player that week
  playoff_games/_starts        ESPN weeks 15-16 (the workbook's playoff panels are free-form); type codes below
  (Pro Bowl / Futures Game)    workbook panels only; imported with the 2024 panels in 2e (exhibition lineups since
                               2024 use slots outside the 9-slot set, see PLAN 2e)

Every difference between the workbook and ESPN is written to docs/reconciliation/workbook-vs-espn.md (rule R7); the
only expected ones are decisions §6 2025 (NH Wk 10 Demercado, RM Wk 2 K), fixed through data/corrections.yaml.
"""

from __future__ import annotations

import json
from pathlib import Path

from ingest import corrections, espn
from ingest.common import DATA, RAW, ROOT, norm, read_table
from ingest.workbook import read_blocks

SEASONS = (2025,)
RECON = ROOT / "docs" / "reconciliation" / "workbook-vs-espn.md"
SECTION_POSITIONS = {"QUARTERBACK": "QB", "RUNNING BACK": "RB", "WIDE RECEIVER": "WR", "TIGHT END": "TE",
                     "DEF/SP": "DST", "KICKER": "K"}  # fmt: skip


class WorkbookSeasonError(RuntimeError):
    pass


def playoff_type(tier: str, week: int, first_week: int, ladder_winners: set[str], sides: tuple[str, str]) -> int:
    """ESPN bracket tier -> playoff type code (docs/schema.md), same scheme as Drive 2019–2023 (4-team bracket +
    5–8 consolation ladder): week 15 winners bracket = 2 (semifinal, Drive's "Wild Card"), losers ladder = 6;
    week 16 winners bracket = 1 (Becker Bowl), winners consolation = 3 (third place), losers ladder = 5 between the
    two week-15 ladder winners, 7 between the two losers."""
    if week == first_week:
        codes = {"WINNERS_BRACKET": 2, "LOSERS_CONSOLATION_LADDER": 6}
    elif week == first_week + 1:
        if tier == "LOSERS_CONSOLATION_LADDER":
            won = {s in ladder_winners for s in sides}
            if len(won) != 1:
                raise WorkbookSeasonError(f"week {week} ladder game {sides}: one week-15 winner and one loser")
            return 5 if won == {True} else 7
        codes = {"WINNERS_BRACKET": 1, "WINNERS_CONSOLATION_LADDER": 3}
    else:
        codes = {}
    if tier not in codes:
        raise WorkbookSeasonError(f"week {week}: no type code for ESPN tier {tier}")
    return codes[tier]


class SeasonImport:
    def __init__(self, tables: dict[str, list[dict]], note, team_name, espn_dir: Path = RAW / "espn") -> None:
        self.tables, self.note, self.team_name, self.espn_dir = tables, note, team_name, espn_dir
        self.by_espn = {p["espn_id"]: p["player_id"] for p in tables["players"] if p["espn_id"] is not None}
        aliases = read_table(DATA / "player_aliases.csv")
        self.alias = {(a["alias"], int(a["season"]), a["franchise_id"]): a["player_id"] for a in aliases
                      if a["source"] in ("workbook", "manual") and a["season"]}  # fmt: skip
        self.diffs: list[str] = []

    def _week(self, season: int, week: int) -> list[dict]:
        path = self.espn_dir / str(season) / f"week-{week:02d}.json"
        if not path.exists():
            raise WorkbookSeasonError(f"{path.relative_to(ROOT)} missing: run the ingest workflow for {season}")
        return espn.parse_lineups(json.loads(path.read_text(encoding="utf-8")), week)

    def _pid(self, r: dict) -> str | None:
        return None if r["espn_player_id"] is None else self.by_espn[r["espn_player_id"]]

    def run(self, season: int) -> None:
        data = json.loads((self.espn_dir / str(season) / "season.json").read_text(encoding="utf-8"))
        sched = data["settings"]["scheduleSettings"]
        weeks = sched["matchupPeriodCount"]
        divisions = {d["id"]: d["name"] for d in sched["divisions"]}
        prev = max((s for s in self.tables["seasons"] if s["season"] < season), key=lambda s: s["season"])
        div_letter = {prev["div_a_name"]: "a", prev["div_b_name"]: "b"}  # keep last season's a/b naming
        if set(divisions.values()) != set(div_letter):
            raise WorkbookSeasonError(f"{season}: ESPN divisions {divisions} != {prev['season']}'s {div_letter}")
        bonus = data["settings"]["scoringSettings"]["homeTeamBonus"]
        self.tables["seasons"].append({"season": season, "reg_season_weeks": weeks, "num_teams": len(data["teams"]),
                                       "home_bonus": int(bonus), "div_a_name": prev["div_a_name"],
                                       "div_b_name": prev["div_b_name"], "source": "espn"})  # fmt: skip
        seeds = {}
        blocks = {}
        headers = {
            norm(self.team_name(espn.FRANCHISE[t["id"]], season)): espn.FRANCHISE[t["id"]] for t in data["teams"]
        }
        for b in read_blocks(season):
            code = headers.get(norm(b.header))
            if code is None or b.problems:
                raise WorkbookSeasonError(f"{season} block {b.header!r}: no franchise or problems {b.problems}")
            blocks[code] = b
        for t in data["teams"]:
            code = espn.FRANCHISE[t["id"]]
            seeds[code] = t["playoffSeed"]
            self.tables["franchise_seasons"].append({"season": season, "franchise_id": code,
                                                     "team_name": self.team_name(code, season),
                                                     "division": div_letter[divisions[t["divisionId"]]]})  # fmt: skip
        sched_rows = sorted(espn.parse_schedule(data), key=lambda r: (r["period"], r["espn_id"]))
        self._regular(season, weeks, bonus, [r for r in sched_rows if r["period"] <= weeks], blocks)
        self._playoffs(season, weeks, [r for r in sched_rows if r["period"] > weeks], seeds)

    # ------------------------------------------------------------ regular season
    def _regular(self, season: int, weeks: int, bonus, rows: list[dict], blocks: dict) -> None:
        next_id = max(g["game_id"] for g in self.tables["games"]) + 1
        for r in rows:
            if r["away_adjustment"] or r["home_adjustment"]:
                raise WorkbookSeasonError(f"{season} wk {r['period']}: regular-season adjustment {r}")
            g = {"game_id": next_id, "season": season, "week": r["period"], "away_franchise": r["away_franchise"],
                 "home_franchise": r["home_franchise"], "home_bonus": int(bonus), "away_final": int(r["away_total"]),
                 "home_final": int(r["home_total"]), "source": "workbook"}  # fmt: skip
            next_id += 1
            self.tables["games"].append(g)
        espn_week = {w: self._week(season, w) for w in range(1, weeks + 1)}
        for g in (g for g in self.tables["games"] if g["season"] == season):
            for side in ("away", "home"):
                fr = g[f"{side}_franchise"]
                es = [r for r in espn_week[g["week"]] if r["franchise_id"] == fr]
                self.tables["starts"].extend(self._starts(season, g, side, blocks[fr], es))

    def _starts(self, season: int, g: dict, side: str, block, es: list[dict]) -> list[dict]:
        week, fr = g["week"], g[f"{side}_franchise"]
        wb = []
        for (section, label, w), pts in block.points.items():
            if w != week:
                continue
            pid = self.alias.get((label, season, fr))
            if pid is None:
                raise WorkbookSeasonError(f"{season} {fr} wk {week} {label!r}: no alias (run python -m ingest.aliases)")
            wb.append({"pid": pid, "label": label, "points": pts,
                       "ref": f"{season}!{block.cells[(section, label, w)]}"})  # fmt: skip
        by_pid = {self._pid(r): r for r in es if r["espn_player_id"] is not None}
        out, left_wb = [], []
        for x in wb:
            r = by_pid.pop(x["pid"], None)
            if r is None:
                left_wb.append(x)
                continue
            out.append((x, r))
        left_es = list(by_pid.values()) + [r for r in es if r["espn_player_id"] is None]
        if len(left_wb) != len(left_es) or len(left_wb) > 1:
            raise WorkbookSeasonError(f"{season} {fr} wk {week}: workbook {left_wb} vs ESPN {left_es} don't pair up")
        if left_wb:  # one start, different player per source: keep the workbook's, report it (corrections decide)
            x, r = left_wb[0], left_es[0]
            out.append((x, r))
            self.diffs.append(f"{season} wk {week} {fr} {r['slot']}: workbook `{x['label']}` ({x['pid']}, "
                              f"{x['points']}) vs ESPN {r['full_name']} ({self._pid(r)}, {r['points']:g}) "
                              f"[{x['ref']}]")  # fmt: skip
        rows = []
        for x, r in out:
            if x["points"] != r["points"] and x["pid"] == self._pid(r):
                self.diffs.append(f"{season} wk {week} {fr} {r['slot']}: {x['pid']} workbook {x['points']} vs ESPN "
                                  f"{r['points']:g} [{x['ref']}]")  # fmt: skip
            rows.append({"game_id": g["game_id"], "side": side, "slot": r["slot"], "player_id": x["pid"],
                         "points": int(x["points"]), "source_ref": x["ref"]})  # fmt: skip
        if len(rows) != 9:
            raise WorkbookSeasonError(f"{season} {fr} wk {week}: {len(rows)} starts")
        return rows

    # ------------------------------------------------------------ playoffs (ESPN)
    def _playoffs(self, season: int, weeks: int, rows: list[dict], seeds: dict[str, int]) -> None:
        next_id = max(g["game_id"] for g in self.tables["playoff_games"]) + 1
        ladder_winners: set[str] = set()
        for r in rows:
            week = r["period"]
            if r["away_adjustment"]:
                raise WorkbookSeasonError(f"{season} wk {week}: adjustment on the away side {r}")
            sides = (r["away_franchise"], r["home_franchise"])
            typ = playoff_type(r["tier"], week, weeks + 1, ladder_winners, sides)
            if typ == 6:  # home wins ties (decisions §3)
                ladder_winners.add(sides[1] if r["home_total"] >= r["away_total"] else sides[0])
            g = {"game_id": next_id, "season": season, "week": week, "type_code": typ, "away_side": sides[0],
                 "home_side": sides[1], "away_seed": seeds[sides[0]], "home_seed": seeds[sides[1]],
                 "hfa_adjustment": int(r["home_adjustment"]), "away_final": int(r["away_total"]),
                 "home_final": int(r["home_total"]), "source": "espn"}  # fmt: skip
            next_id += 1
            self.tables["playoff_games"].append(g)
            for s in self._week(season, week):
                side = "away" if s["franchise_id"] == sides[0] else "home" if s["franchise_id"] == sides[1] else None
                if side is None:
                    continue
                if s.get("empty"):  # decisions §6 2025: empty slot = blank player, 0 points
                    self.note(f"{season} wk {week} {s['franchise_id']} {s['slot']}: empty slot (no starter)")
                self.tables["playoff_starts"].append({
                    "game_id": g["game_id"], "side": side, "slot": s["slot"], "player_id": self._pid(s),
                    "points": int(s["points"]),
                    "source_ref": None if s["espn_player_id"] is None else str(s["espn_player_id"])})  # fmt: skip

    def write_recon(self) -> None:
        lines = ["# Workbook vs ESPN (2025+)", "",
                 "*Generated by `python -m ingest.drive` (`ingest/workbook_season.py`); do not hand-edit.* Every "
                 "regular-season start", "in the workbook paired with the ESPN start of the same team, week and "
                 "player; listed here when the", "player or the points differ. Fixes go in `data/corrections.yaml` "
                 "(decisions §6).", "", f"**{len(self.diffs)} differences.**", ""]  # fmt: skip
        fixed = {str(e.get("source_ref")) for e in corrections.load() if e.get("type", "").startswith("start_")}
        for d in self.diffs:
            ref = d.rsplit("[", 1)[1].rstrip("]")
            lines.append(
                f"- {d}" + (" — corrected in `data/corrections.yaml`" if ref in fixed else " — **not corrected**")
            )
        RECON.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")


def build(tables: dict[str, list[dict]], note, team_name) -> SeasonImport:
    """Append the workbook seasons to `tables` (before corrections). Call .write_recon() on the result to publish the
    reconciliation report."""
    imp = SeasonImport(tables, note, team_name)
    for season in SEASONS:
        imp.run(season)
    return imp
