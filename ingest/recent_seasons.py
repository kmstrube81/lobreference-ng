"""Seasons after Drive (2025+) -> rows appended to the master tables (Phase 2c: 2025, Phase 2d: 2026+).

Run by `python -m ingest.drive` (one command rebuilds every master CSV; corrections are applied after this step).
Sources (docs/decisions.md §2): 2025 = the Weekly Scoring workbook, corrected per §6; 2026+ = ESPN, with the workbook
only cross-checked.

  seasons, franchise_seasons   ESPN season.json settings/teams (home bonus, divisions); team names from the lineage
                               (ingest.drive.LINEAGE / current names), checked against the workbook block headers
  games                        pairings, home side and recorded finals from ESPN season.json (matchup totalPoints,
                               which include the home bonus). Only weeks whose matchups ESPN marks final (`winner`);
                               a season in progress imports its finished weeks; a new season joins on its first one
  starts                       2025: workbook player rows (points as written, source_ref `2025!C45`), player via the
                               workbook aliases; the lineup *slot* comes from the ESPN start of the same player.
                               2026+: the ESPN lineup (source_ref = ESPN player id), player via players.espn_id
  playoff_games/_starts        ESPN weeks 15-16 (the workbook's playoff panels are free-form); type codes below
  (Pro Bowl / Futures Game)    workbook panels only; imported with the 2024 panels in 2e

Every start where the workbook and ESPN disagree is listed in docs/reconciliation/workbook-vs-espn.md (rule R7).
2025: fixed through data/corrections.yaml (decisions §6). 2026+: ESPN wins, the workbook difference is only reported.
"""

from __future__ import annotations

import json
from pathlib import Path

from ingest import corrections, espn
from ingest.common import DATA, RAW, ROOT, norm, read_table
from ingest.workbook import read_blocks

FIRST_ESPN = 2026  # decisions §2: 2025 = workbook, 2026+ = ESPN


def seasons(espn_dir: Path = RAW / "espn") -> dict[int, str]:
    """Season -> source of the starts. 2025 is the workbook; every later season ESPN has saved with at least one
    finished week is ESPN, so a new season joins on its first finished week (the weekly ingest, Phase 5a)."""
    out = {2025: "workbook"}
    for path in sorted(espn_dir.glob("*/season.json")):
        season = int(path.parent.name)
        data = json.loads(path.read_text(encoding="utf-8"))
        if season >= FIRST_ESPN and any(r["decided"] for r in espn.parse_schedule(data)):
            out[season] = "espn"
    return out


RECON = ROOT / "docs" / "reconciliation" / "workbook-vs-espn.md"
SECTION_POSITIONS = {"QUARTERBACK": "QB", "RUNNING BACK": "RB", "WIDE RECEIVER": "WR", "TIGHT END": "TE",
                     "DEF/SP": "DST", "KICKER": "K"}  # fmt: skip


class SeasonImportError(RuntimeError):
    pass


def playoff_type(tier: str, week: int, first_week: int, seeds: tuple[int, int]) -> int | None:
    """ESPN bracket tier -> playoff type code (docs/schema.md); None for a game that isn't stored.

    From 2024 (Kasey, 2026-12-04; decisions §3): week 15 winners bracket = 2 (semifinal, Drive's "Wild Card"); the
    week-15 losers-ladder games ARE the fifth-place (seeds 5 v 6) and seventh-place (7 v 8) games. Week 16 winners
    bracket = 1 (Becker Bowl), winners consolation = 3 (third place). Week-16 losers-ladder games exist only because
    ESPN won't schedule the real 5th/7th place games in week 16; they're ignored (None)."""
    if week == first_week:
        if tier == "LOSERS_CONSOLATION_LADDER":
            pair = set(seeds)
            if pair not in ({5, 6}, {7, 8}):
                raise SeasonImportError(f"week {week} ladder game between seeds {seeds}: expected 5 v 6 or 7 v 8")
            return 5 if pair == {5, 6} else 7
        codes = {"WINNERS_BRACKET": 2}
    elif week == first_week + 1:
        if tier == "LOSERS_CONSOLATION_LADDER":
            return None
        codes = {"WINNERS_BRACKET": 1, "WINNERS_CONSOLATION_LADDER": 3}
    else:
        codes = {}
    if tier not in codes:
        raise SeasonImportError(f"week {week}: no type code for ESPN tier {tier}")
    return codes[tier]


class SeasonImport:
    def __init__(self, tables: dict[str, list[dict]], note, team_name, espn_dir: Path = RAW / "espn") -> None:
        self.tables, self.note, self.team_name, self.espn_dir = tables, note, team_name, espn_dir
        self.by_espn = {p["espn_id"]: p["player_id"] for p in tables["players"] if p["espn_id"] is not None}
        aliases = read_table(DATA / "player_aliases.csv")
        self.alias = {(a["alias"], int(a["season"]), a["franchise_id"]): a["player_id"] for a in aliases
                      if a["source"] in ("workbook", "manual") and a["season"]}  # fmt: skip
        self.diffs: list[str] = []
        self.sources: dict[int, str] = {}

    def _week(self, season: int, week: int) -> list[dict]:
        path = self.espn_dir / str(season) / f"week-{week:02d}.json"
        if not path.exists():
            raise SeasonImportError(f"{path.relative_to(ROOT)} missing: run the ingest workflow for {season}")
        return espn.parse_lineups(json.loads(path.read_text(encoding="utf-8")), week)

    def _pid(self, r: dict) -> str | None:
        return None if r["espn_player_id"] is None else self.by_espn[r["espn_player_id"]]

    def run(self, season: int, source: str) -> None:
        data = json.loads((self.espn_dir / str(season) / "season.json").read_text(encoding="utf-8"))
        sched = data["settings"]["scheduleSettings"]
        weeks = sched["matchupPeriodCount"]
        divisions = {d["id"]: d["name"] for d in sched["divisions"]}
        prev = max((s for s in self.tables["seasons"] if s["season"] < season), key=lambda s: s["season"])
        div_letter = {prev["div_a_name"]: "a", prev["div_b_name"]: "b"}  # keep last season's a/b naming
        if set(divisions.values()) != set(div_letter):
            raise SeasonImportError(f"{season}: ESPN divisions {divisions} != {prev['season']}'s {div_letter}")
        bonus = data["settings"]["scoringSettings"]["homeTeamBonus"]
        self.tables["seasons"].append({"season": season, "reg_season_weeks": weeks, "num_teams": len(data["teams"]),
                                       "home_bonus": int(bonus), "div_a_name": prev["div_a_name"],
                                       "div_b_name": prev["div_b_name"], "source": "espn"})  # fmt: skip
        seeds = {}
        blocks = {}
        headers = {
            norm(self.team_name(espn.FRANCHISE[t["id"]], season)): espn.FRANCHISE[t["id"]] for t in data["teams"]
        }
        has_sheet = str(season) in self._sheets()
        if source == "workbook" and not has_sheet:
            raise SeasonImportError(f"{season}: no workbook sheet")
        for b in read_blocks(season) if has_sheet else []:
            code = headers.get(norm(b.header))
            if code is None or b.problems:
                raise SeasonImportError(f"{season} block {b.header!r}: no franchise or problems {b.problems}")
            blocks[code] = b
        for t in data["teams"]:
            code = espn.FRANCHISE[t["id"]]
            seeds[code] = t["playoffSeed"]
            self.tables["franchise_seasons"].append({"season": season, "franchise_id": code,
                                                     "team_name": self.team_name(code, season),
                                                     "division": div_letter[divisions[t["divisionId"]]]})  # fmt: skip
        sched_rows = sorted(espn.parse_schedule(data), key=lambda r: (r["period"], r["espn_id"]))
        final = {
            p for p in {r["period"] for r in sched_rows} if all(r["decided"] for r in sched_rows if r["period"] == p)
        }
        open_weeks = sorted({r["period"] for r in sched_rows} - final)
        if open_weeks:
            if any(w > min(open_weeks) for w in final):
                raise SeasonImportError(f"{season}: week {min(open_weeks)} isn't final but a later week is")
            self.note(f"{season}: weeks {open_weeks[0]}-{open_weeks[-1]} not final on ESPN yet; not imported")
        self.source = self.sources[season] = source
        regular = [r for r in sched_rows if r["period"] <= weeks and r["period"] in final]
        self._regular(season, bonus, regular, blocks)
        self._playoffs(season, weeks, [r for r in sched_rows if r["period"] > weeks and r["period"] in final], seeds)

    def _sheets(self) -> list[str]:
        if not hasattr(self, "_sheet_names"):
            import openpyxl

            from ingest.workbook import WORKBOOK

            self._sheet_names = openpyxl.load_workbook(WORKBOOK, read_only=True).sheetnames
        return self._sheet_names

    # ------------------------------------------------------------ regular season
    def _regular(self, season: int, bonus, rows: list[dict], blocks: dict) -> None:
        next_id = max(g["game_id"] for g in self.tables["games"]) + 1
        new = []
        for r in rows:
            if r["away_adjustment"] or r["home_adjustment"]:
                raise SeasonImportError(f"{season} wk {r['period']}: regular-season adjustment {r}")
            g = {"game_id": next_id, "season": season, "week": r["period"], "away_franchise": r["away_franchise"],
                 "home_franchise": r["home_franchise"], "home_bonus": int(bonus), "away_final": int(r["away_total"]),
                 "home_final": int(r["home_total"]), "source": self.source}  # fmt: skip
            next_id += 1
            new.append(g)
        self.tables["games"].extend(new)
        espn_week = {w: self._week(season, w) for w in sorted({g["week"] for g in new})}
        for g in new:
            for side in ("away", "home"):
                fr = g[f"{side}_franchise"]
                es = [r for r in espn_week[g["week"]] if r["franchise_id"] == fr]
                self.tables["starts"].extend(self._starts(season, g, side, blocks.get(fr), es))

    def _starts(self, season: int, g: dict, side: str, block, es: list[dict]) -> list[dict]:
        """Pair the workbook's starts with ESPN's (same player; one leftover each pairs up), report differences, and
        return the rows from the season's source."""
        week, fr = g["week"], g[f"{side}_franchise"]
        wb = []
        for (section, label, w), pts in block.points.items() if block else []:
            if w != week:
                continue
            pid = self.alias.get((label, season, fr))
            if pid is None:
                raise SeasonImportError(f"{season} {fr} wk {week} {label!r}: no alias (run python -m ingest.aliases)")
            wb.append({"pid": pid, "label": label, "points": pts,
                       "ref": f"{season}!{block.cells[(section, label, w)]}"})  # fmt: skip
        if not wb:  # 2026+: the workbook may not have this week (yet)
            if self.source == "workbook":
                raise SeasonImportError(f"{season} {fr} wk {week}: no workbook starts")
            return [self._espn_row(g, side, r) for r in es]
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
            raise SeasonImportError(f"{season} {fr} wk {week}: workbook {left_wb} vs ESPN {left_es} don't pair up")
        if left_wb:  # one start, different player per source: report it (2025: corrections decide; 2026+: ESPN wins)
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
            if self.source == "workbook":
                rows.append({"game_id": g["game_id"], "side": side, "slot": r["slot"], "player_id": x["pid"],
                             "points": int(x["points"]), "source_ref": x["ref"]})  # fmt: skip
            else:
                rows.append(self._espn_row(g, side, r))
        if len(rows) != 9:
            raise SeasonImportError(f"{season} {fr} wk {week}: {len(rows)} starts")
        return rows

    def _espn_row(self, g: dict, side: str, r: dict) -> dict:
        if r.get("empty"):  # decisions §6 2025: empty slot = blank player, 0 points
            self.note(f"{g['season']} wk {g['week']} {r['franchise_id']} {r['slot']}: empty slot (no starter)")
        if not float(r["points"]).is_integer():
            raise SeasonImportError(f"{g['season']} wk {g['week']} {r['full_name']}: fractional points {r['points']}")
        return {"game_id": g["game_id"], "side": side, "slot": r["slot"], "player_id": self._pid(r),
                "points": int(r["points"]),
                "source_ref": None if r["espn_player_id"] is None else str(r["espn_player_id"])}  # fmt: skip

    # ------------------------------------------------------------ playoffs (ESPN)
    def _playoffs(self, season: int, weeks: int, rows: list[dict], seeds: dict[str, int]) -> None:
        next_id = max(g["game_id"] for g in self.tables["playoff_games"]) + 1
        for r in rows:
            week = r["period"]
            if r["away_adjustment"]:
                raise SeasonImportError(f"{season} wk {week}: adjustment on the away side {r}")
            sides = (r["away_franchise"], r["home_franchise"])
            typ = playoff_type(r["tier"], week, weeks + 1, (seeds[sides[0]], seeds[sides[1]]))
            if typ is None:
                self.note(f"{season} wk {week} {sides[0]} at {sides[1]}: week-16 consolation game, not stored")
                continue
            g = {"game_id": next_id, "season": season, "week": week, "type_code": typ, "away_side": sides[0],
                 "home_side": sides[1], "away_seed": seeds[sides[0]], "home_seed": seeds[sides[1]],
                 "hfa_adjustment": int(r["home_adjustment"]), "away_final": int(r["away_total"]),
                 "home_final": int(r["home_total"]), "source": "espn"}  # fmt: skip
            next_id += 1
            self.tables["playoff_games"].append(g)
            for s in self._week(season, week):
                side = "away" if s["franchise_id"] == sides[0] else "home" if s["franchise_id"] == sides[1] else None
                if side is not None:
                    self.tables["playoff_starts"].append(self._espn_row(g, side, s))

    def write_recon(self) -> None:
        lines = ["# Workbook vs ESPN (2025+)", "",
                 "*Generated by `python -m ingest.drive` (`ingest/recent_seasons.py`); do not hand-edit.* Every "
                 "regular-season start", "in the workbook paired with the ESPN start of the same team, week and "
                 "player; listed here when the", "player or the points differ. Fixes go in `data/corrections.yaml` "
                 "(decisions §6).", "", f"**{len(self.diffs)} differences.**", ""]  # fmt: skip
        fixed = {str(e.get("source_ref")) for e in corrections.load() if e.get("type", "").startswith("start_")}
        for d in self.diffs:
            ref = d.rsplit("[", 1)[1].rstrip("]")
            if self.sources[int(d[:4])] == "espn":
                status = "ESPN is the source; workbook not used"
            else:
                status = "corrected in `data/corrections.yaml`" if ref in fixed else "**not corrected**"
            lines.append(f"- {d} — {status}")
        RECON.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")


def build(tables: dict[str, list[dict]], note, team_name, after=None) -> SeasonImport:
    """Append the workbook seasons to `tables` (before corrections). Call .write_recon() on the result to publish the
    reconciliation report. `after(season)` runs once each season is in (the workbook Pro Bowl / Futures panels)."""
    imp = SeasonImport(tables, note, team_name)
    for season, source in seasons(imp.espn_dir).items():
        imp.run(season, source)
        if after is not None:
            after(season)
    return imp
