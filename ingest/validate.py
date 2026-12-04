"""Validate the master CSVs in data/ against docs/schema.md and docs/decisions.md §3 / §5.

Usage:  python -m ingest.validate [--data DIR] [--site DIR] [--reports DIR]

Exit 0 when there are no errors (warnings are printed but don't fail). A table whose CSV doesn't exist yet is
treated as empty, so this runs on an empty dataset; foreign keys into a missing table are skipped until that
table exists. Rule IDs in messages:

  S*  structure (schema.md): header, types, nulls, enums, keys, sort order, foreign keys
  R1  team totals are recomputed from player rows (never trusted from the source)
  R2  final = Σ starts (+ home bonus / playoff HFA for the home side)
  R3  one regular-season game per franchise per week, weeks 1..reg_season_weeks only
  R4  W/L is never stored (enforced by the S1 header check: no W/L columns exist)
  R5  9 starters per side, one per slot (an empty slot = blank player_id, 0 points)
  R6  unresolved player names (reports/needs_alias.csv) fail validation
  R7  two-source differences: reported by the importers, not here
  L*  league rules from decisions.md §3 and schema.md table notes
  C*  data/corrections.yaml entries are well formed
  K*  data/known_issues.yaml: a listed error is reported as a warning ("known") instead of failing; an entry that
      no longer matches any error fails (K1) so the list can only shrink. Empty by the end of Phase 2e.
"""

from __future__ import annotations

import argparse
import csv
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path

import yaml

from ingest.corrections import KNOWN_TYPES as KNOWN_CORRECTION_TYPES
from ingest.schema import (
    CODE_RE,
    EXHIBITION_IDS,
    EXHIBITION_TYPES,
    LEDGER_PARTIES,
    POSITIONS,
    SLOT_ELIGIBILITY,
    SLOTS,
    SLUG_RE,
    TABLES,
    Col,
    Table,
)

ROOT = Path(__file__).resolve().parents[1]
INT_RE = re.compile(r"^-?\d+$")
NUM_RE = re.compile(r"^-?\d+(\.\d+)?$")
PICK_RE = re.compile(r"^(\d{4}) ([A-Za-z0-9]+)$")
LIST_SEP = " | "
UI_ROLES = {"placeholder", "loader", "failed-loader", "banner"}
HFA_FORMULA_FROM = 2021  # decisions §3: 5 + 3 × max(0, Δwins), max 17, from 2021
FUTURES_WEEK = 18  # decisions §3
MAX_SHOWN = 25  # per rule, so one systematic error doesn't bury the rest

Row = dict[str, object]


@dataclass
class Report:
    errors: dict[str, list[str]] = field(default_factory=lambda: defaultdict(list))
    warnings: dict[str, list[str]] = field(default_factory=lambda: defaultdict(list))

    def err(self, rule: str, msg: str) -> None:
        self.errors[rule].append(msg)

    def warn(self, rule: str, msg: str) -> None:
        self.warnings[rule].append(msg)

    @property
    def n_errors(self) -> int:
        return sum(len(v) for v in self.errors.values())


# ---------------------------------------------------------------- loading + structure (S*)
def _parse(col: Col, raw: str, where: str, rep: Report) -> object:
    if raw == "":
        if not col.nullable:
            rep.err("S2", f"{where}: {col.name} is required")
        return None
    ok = True
    value: object = raw
    match col.kind:
        case "int" | "intenum":
            ok = bool(INT_RE.match(raw))
            value = int(raw) if ok else raw
            if ok and col.kind == "intenum" and value not in col.values:
                rep.err("S3", f"{where}: {col.name}={raw} not in {sorted(col.values)}")
        case "num":  # whole or decimal (award_votes.vote_value: 2024 MVP half votes)
            ok = bool(NUM_RE.match(raw))
            value = (int(raw) if INT_RE.match(raw) else float(raw)) if ok else raw
        case "slug":
            ok = bool(SLUG_RE.match(raw))
        case "code" | "side_id":
            ok = bool(CODE_RE.match(raw))
        case "party":
            ok = raw in LEDGER_PARTIES or bool(CODE_RE.match(raw))
        case "enum":
            if raw not in col.values:
                rep.err("S3", f"{where}: {col.name}={raw!r} not in {sorted(col.values)}")
        case "list":
            value = raw.split(LIST_SEP)
            ok = all(v and v == v.strip() for v in value)
    if not ok:
        rep.err("S2", f"{where}: {col.name}={raw!r} is not a valid {col.kind}")
    return value


def load(data_dir: Path, rep: Report) -> dict[str, list[Row]]:
    data: dict[str, list[Row]] = {}
    for table in TABLES.values():
        path = data_dir / f"{table.name}.csv"
        if not path.exists():
            continue
        with path.open(encoding="utf-8", newline="") as fh:
            reader = csv.reader(fh)
            header = next(reader, [])
            if header != table.columns:
                rep.err("S1", f"{path.name}: header {header} != schema {table.columns}")
                continue
            rows: list[Row] = []
            for line_no, raw in enumerate(reader, start=2):
                where = f"{path.name}:{line_no}"
                if len(raw) != len(header):
                    rep.err("S1", f"{where}: {len(raw)} fields, expected {len(header)}")
                    continue
                before = rep.n_errors
                row: Row = {c.name: _parse(c, v, where, rep) for c, v in zip(table.cols, raw, strict=True)}
                row["_where"] = where
                if rep.n_errors == before:  # rows with bad values are reported once, then kept out of rule checks
                    rows.append(row)
        data[table.name] = rows
    return data


def _key(row: Row, cols: tuple[str, ...]) -> tuple:
    # None sorts first; ints and strings never share a column, so plain comparison is safe.
    return tuple((row[c] is not None, row[c] if row[c] is not None else 0) for c in cols)


def check_keys_and_refs(data: dict[str, list[Row]], rep: Report) -> None:
    for name, rows in data.items():
        table: Table = TABLES[name]
        for cols in (table.pk, *table.unique):
            # Like SQL UNIQUE, a nullable unique column (players.espn_id) may be blank on many rows.
            seen: Counter = Counter(
                tuple(r[c] for c in cols) for r in rows if cols == table.pk or all(r[c] is not None for c in cols)
            )
            for k, n in seen.items():
                if n > 1:
                    rep.err("S4", f"{name}.csv: {n} rows share {dict(zip(cols, k, strict=True))}")
        keys = [_key(r, table.pk) for r in rows]
        for i in range(1, len(keys)):
            if keys[i] < keys[i - 1]:
                rep.err("S5", f"{rows[i]['_where']}: rows not sorted by primary key {table.pk}")
                break
        for col in table.cols:
            if not col.ref or col.ref[0] not in data:
                continue
            target = {r[col.ref[1]] for r in data[col.ref[0]]}
            for r in rows:
                values = r[col.name] if col.kind == "list" else [r[col.name]]
                for v in values or []:
                    if v is not None and v not in target:
                        rep.err("S6", f"{r['_where']}: {col.name}={v!r} not in {col.ref[0]}.{col.ref[1]}")


# ---------------------------------------------------------------- rules
def _sums(starts: list[Row]) -> dict[tuple, int]:
    out: dict[tuple, int] = defaultdict(int)
    for s in starts:
        out[(s["game_id"], s["side"])] += s["points"]
    return out


def check_lineups(games: list[Row], starts: list[Row], table: str, rep: Report) -> None:
    """R5: every side of every game has exactly one start in each of the 9 slots. A slot the owner left empty is a row
    with a blank player_id, and it must score 0 (decisions §6 2025)."""
    slots: dict[tuple, list[str]] = defaultdict(list)
    for s in starts:
        slots[(s["game_id"], s["side"])].append(s["slot"])
        if s["player_id"] is None and s["points"] != 0:
            rep.err("R5", f"{s['_where']}: empty {s['slot']} slot (no player) scored {s['points']}")
    for g in games:
        for side in ("away", "home"):
            got = sorted(slots.get((g["game_id"], side), []), key=SLOTS.index)
            if got != list(SLOTS):
                rep.err("R5", f"{table} game {g['game_id']} {side}: slots {got} != {list(SLOTS)}")


def check_totals(games: list[Row], starts: list[Row], bonus_col: str, table: str, rep: Report) -> None:
    """R1/R2: recorded finals must equal the recomputed sums (+ bonus for the home side)."""
    sums = _sums(starts)
    for g in games:
        away = sums.get((g["game_id"], "away"), 0)
        home = sums.get((g["game_id"], "home"), 0) + g[bonus_col]
        if g["away_final"] != away or g["home_final"] != home:
            rep.err(
                "R2",
                f"{table} game {g['game_id']} ({g['season']} wk {g['week']}): recorded "
                f"{g['away_final']}-{g['home_final']}, recomputed {away}-{home} "
                f"(home incl. {bonus_col} {g[bonus_col]})",
            )


def check_schedule(data: dict[str, list[Row]], rep: Report) -> None:
    """R3: weeks in range; each franchise plays exactly once in every week that has games."""
    seasons = {s["season"]: s for s in data.get("seasons", [])}
    members: dict[int, set[str]] = defaultdict(set)
    for fs in data.get("franchise_seasons", []):
        members[fs["season"]].add(fs["franchise_id"])
    plays: dict[tuple[int, int], Counter] = defaultdict(Counter)
    for g in data.get("games", []):
        s = seasons.get(g["season"])
        if g["away_franchise"] == g["home_franchise"]:
            rep.err("R3", f"games {g['game_id']}: franchise plays itself")
        if s and not 1 <= g["week"] <= s["reg_season_weeks"]:
            rep.err("R3", f"games {g['game_id']}: week {g['week']} outside 1..{s['reg_season_weeks']} ({g['season']})")
        if s and s["home_bonus"] != g["home_bonus"]:
            rep.warn("L1", f"games {g['game_id']}: home_bonus {g['home_bonus']} != season {s['home_bonus']}")
        plays[(g["season"], g["week"])].update([g["away_franchise"], g["home_franchise"]])
    for (season, week), counts in sorted(plays.items()):
        for f, n in counts.items():
            if n > 1:
                rep.err("R3", f"{season} wk {week}: {f} plays {n} games")
            if members.get(season) and f not in members[season]:
                rep.err("R3", f"{season} wk {week}: {f} has no franchise_seasons row")
        for f in sorted(members.get(season, set()) - set(counts)):
            rep.err("R3", f"{season} wk {week}: {f} has no game")


def check_seasons(data: dict[str, list[Row]], rep: Report) -> None:
    """L2: team count and division assignment agree with the season row."""
    by_season: dict[int, list[Row]] = defaultdict(list)
    for fs in data.get("franchise_seasons", []):
        by_season[fs["season"]].append(fs)
    for s in data.get("seasons", []):
        rows = by_season.get(s["season"], [])
        if rows and len(rows) != s["num_teams"]:
            rep.err("L2", f"{s['season']}: {len(rows)} franchise_seasons rows, num_teams {s['num_teams']}")
        has_divs = s["div_a_name"] is not None
        for fs in rows:
            if (fs["division"] is not None) != has_divs:
                rep.err("L2", f"{fs['_where']}: division {fs['division']!r} but season has_divisions={has_divs}")


def _reg_wins(games: list[Row]) -> dict[tuple[int, str], int]:
    """Regular-season wins from recorded finals; the home team wins ties (decisions §3)."""
    wins: dict[tuple[int, str], int] = defaultdict(int)
    for g in games:
        winner = g["home_franchise"] if g["home_final"] >= g["away_final"] else g["away_franchise"]
        wins[(g["season"], winner)] += 1
    return wins


def check_playoffs(data: dict[str, list[Row]], rep: Report) -> None:
    """L3–L5: sides, weeks, seeding and the playoff HFA formula."""
    seasons = {s["season"]: s for s in data.get("seasons", [])}
    franchises = {f["franchise_id"] for f in data.get("franchises", [])}
    wins = _reg_wins(data.get("games", []))
    for g in data.get("playoff_games", []):
        gid, season, typ = g["game_id"], g["season"], g["type_code"]
        exhibition = typ in EXHIBITION_TYPES
        for side in ("away_side", "home_side"):
            v = g[side]
            if exhibition and v not in EXHIBITION_IDS:
                rep.err("L3", f"playoff game {gid}: exhibition {side}={v!r} not in {sorted(EXHIBITION_IDS)}")
            if not exhibition and franchises and v not in franchises:
                rep.err("L3", f"playoff game {gid}: {side}={v!r} is not a franchise")
        s = seasons.get(season)
        if s and g["week"] <= s["reg_season_weeks"]:
            rep.err("L4", f"playoff game {gid}: week {g['week']} is inside the regular season ({season})")
        if typ == 8 and g["week"] != FUTURES_WEEK:
            rep.err("L4", f"playoff game {gid}: Futures Game in week {g['week']}, expected {FUTURES_WEEK}")
        if not exhibition and g["home_seed"] is not None and g["away_seed"] is not None:
            if g["home_seed"] > g["away_seed"]:
                rep.err(
                    "L5",
                    f"playoff game {gid}: home is seed #{g['home_seed']} but away is #{g['away_seed']}; "
                    "the higher seed (#1 highest) must be home",
                )
        if s and typ == 2 and season >= HFA_FORMULA_FROM and g["week"] == s["reg_season_weeks"] + 1:
            delta = max(0, wins[(season, g["home_side"])] - wins[(season, g["away_side"])])
            expected = min(17, 5 + 3 * delta)
            if g["hfa_adjustment"] != expected:
                rep.err(
                    "L5",
                    f"playoff game {gid}: hfa_adjustment {g['hfa_adjustment']}, formula gives {expected} "
                    f"(5 + 3×{delta}, wins difference floored at 0, max 17)",
                )
    check_seed_consistency(data, rep)


def check_seed_consistency(data: dict[str, list[Row]], rep: Report) -> None:
    """L11: a team keeps the same seed in every playoff game of a season (Kasey, decisions §3)."""
    seeds: dict[tuple[int, str], dict[int, list[int]]] = defaultdict(lambda: defaultdict(list))
    for g in data.get("playoff_games", []):
        if g["type_code"] in EXHIBITION_TYPES:
            continue
        for side in ("away", "home"):
            if g[f"{side}_seed"] is not None:
                seeds[(g["season"], g[f"{side}_side"])][g[f"{side}_seed"]].append(g["game_id"])
    for (season, team), by_seed in sorted(seeds.items()):
        if len(by_seed) > 1:
            detail = ", ".join(f"#{s} in game(s) {ids}" for s, ids in sorted(by_seed.items()))
            rep.err("L11", f"{season} {team}: seed changes between playoff games ({detail})")


def check_owners(data: dict[str, list[Row]], rep: Report) -> None:
    """L6: tenure ranges are well formed (overlaps are allowed: co-owners)."""
    for t in data.get("owner_tenure", []):
        if (t["end_season"] is None) != (t["end_week"] is None):
            rep.err("L6", f"{t['_where']}: end_season and end_week must both be set or both empty")
        elif t["end_season"] is not None and (t["end_season"], t["end_week"]) < (t["start_season"], t["start_week"]):
            rep.err("L6", f"{t['_where']}: tenure ends before it starts")
        for w in ("start_week", "end_week"):
            if t[w] is not None and t[w] < 1:
                rep.err("L6", f"{t['_where']}: {w} must be ≥ 1")


def check_awards(data: dict[str, list[Row]], rep: Report) -> None:
    """L7: nominee links required by schema.md (OOTY → owner; MVP/HOF/BAKER/ROOKIE → player)."""
    for v in data.get("award_votes", []):
        if v["award"] == "OOTY" and v["owner_id"] is None:
            rep.err("L7", f"{v['_where']}: OOTY vote needs owner_id")
        if v["award"] in ("MVP", "HOF", "BAKER", "ROOKIE") and v["player_id"] is None:
            rep.err("L7", f"{v['_where']}: {v['award']} vote needs player_id")


def check_transactions(data: dict[str, list[Row]], rep: Report) -> None:
    """L8: parties are ledger parties or franchises; picks are '<season> <franchise_id>'."""
    franchises = {f["franchise_id"] for f in data.get("franchises", [])}
    for t in data.get("transactions", []):
        for p in ("party_a", "party_b"):
            v = t[p]
            if v not in LEDGER_PARTIES and franchises and v not in franchises:
                rep.err("L8", f"{t['_where']}: {p}={v!r} is neither a ledger party nor a franchise")
            for pick in t[f"{p}_picks"] or []:
                m = PICK_RE.match(pick)
                if not m:
                    rep.err("L8", f"{t['_where']}: pick {pick!r} is not '<season> <franchise_id>'")
                elif franchises and m.group(2) not in franchises:
                    rep.err("L8", f"{t['_where']}: pick {pick!r} names unknown franchise")


def check_images(data: dict[str, list[Row]], site_dir: Path, rep: Report) -> None:
    """L9: every image path exists under site/; ui roles and team codes are known.

    Player entity_ids are player_ids (re-keyed in Phase 2b) and must exist in players.
    """
    franchises = {f["franchise_id"] for f in data.get("franchises", [])}
    players = {p["player_id"] for p in data.get("players", [])}
    for r in data.get("images", []):
        if not (site_dir / r["path"]).is_file():
            rep.err("L9", f"{r['_where']}: {r['path']} does not exist under site/")
        if r["entity_type"] == "ui" and r["entity_id"] not in UI_ROLES:
            rep.err("L9", f"{r['_where']}: unknown ui role {r['entity_id']!r}")
        if r["entity_type"] == "player" and players and r["entity_id"] not in players:
            rep.err("L9", f"{r['_where']}: player {r['entity_id']!r} not in players")
        if r["entity_type"] == "team" and franchises and r["entity_id"] not in franchises:
            rep.err("L9", f"{r['_where']}: team {r['entity_id']!r} not in franchises")


def load_corrections(path: Path, data: dict[str, list[Row]], rep: Report) -> list[dict]:
    """C1: corrections.yaml is a list of mappings, each with type, reason and source.

    Returns the well-formed entries. Only `position_exception` is interpreted here; importers own the rest (2e).
    """
    if not path.exists():
        return []
    try:
        entries = yaml.safe_load(path.read_text(encoding="utf-8")) or []
    except yaml.YAMLError as e:
        rep.err("C1", f"{path.name}: not valid YAML: {e}")
        return []
    if not isinstance(entries, list):
        rep.err("C1", f"{path.name}: top level must be a list of entries")
        return []
    players = {p["player_id"] for p in data.get("players", [])}
    ok = []
    for i, e in enumerate(entries, start=1):
        where = f"{path.name} entry {i}"
        if not isinstance(e, dict) or not all(str(e.get(k) or "").strip() for k in ("type", "reason", "source")):
            rep.err("C1", f"{where}: needs non-empty type, reason and source")
            continue
        if e["type"] not in KNOWN_CORRECTION_TYPES:
            rep.err("C1", f"{where}: unknown type {e['type']!r} (known: {sorted(KNOWN_CORRECTION_TYPES)})")
            continue
        if e["type"] == "position_exception":
            if not isinstance(e.get("season"), int) or e.get("position") not in POSITIONS:
                rep.err("C1", f"{where}: position_exception needs integer season and position in {sorted(POSITIONS)}")
                continue
            if players and e.get("player_id") not in players:
                rep.err("C1", f"{where}: player_id {e.get('player_id')!r} not in players")
                continue
        ok.append(e)
    return ok


def check_eligibility(data: dict[str, list[Row]], corrections: list[dict], rep: Report) -> None:
    """L10: a start's slot must accept the player's position (players.position), unless a position_exception
    allows another position for that player and season (decisions §3)."""
    position = {p["player_id"]: p["position"] for p in data.get("players", [])}
    if not position:
        return
    allowed: dict[tuple[str, int], set[str]] = defaultdict(set)
    for e in corrections:
        if e["type"] == "position_exception":
            allowed[(e["player_id"], e["season"])].add(e["position"])
    for games_t, starts_t in (("games", "starts"), ("playoff_games", "playoff_starts")):
        season_of = {g["game_id"]: g["season"] for g in data.get(games_t, [])}
        for s in data.get(starts_t, []):
            pid, season = s["player_id"], season_of.get(s["game_id"])
            if pid not in position or season is None:
                continue  # missing player/game is already an S6 error
            ok_positions = {position[pid]} | allowed[(pid, season)]
            if not ok_positions & SLOT_ELIGIBILITY[s["slot"]]:
                rep.err(
                    "L10",
                    f"{s['_where']}: {pid} ({'/'.join(sorted(ok_positions))}) can't start at {s['slot']} in {season}; "
                    "add a position_exception to corrections.yaml if he really played there",
                )


def check_needs_alias(reports_dir: Path, rep: Report) -> None:
    """R6: any unresolved name left by an importer fails validation."""
    path = reports_dir / "needs_alias.csv"
    if not path.exists():
        return
    with path.open(encoding="utf-8", newline="") as fh:
        rows = list(csv.DictReader(fh))
    for r in rows:
        rep.err("R6", f"needs alias: {r}")


def apply_known_issues(path: Path, rep: Report) -> None:
    """Downgrade errors listed in known_issues.yaml to warnings. Each entry: rule, match (a substring of the error
    message), reason. Entries must keep matching something (K1), so a fixed issue forces its entry's removal."""
    if not path.exists():
        return
    try:
        entries = yaml.safe_load(path.read_text(encoding="utf-8")) or []
    except yaml.YAMLError as e:
        rep.err("K0", f"{path.name}: not valid YAML: {e}")
        return
    if not isinstance(entries, list):
        rep.err("K0", f"{path.name}: top level must be a list")
        return
    for i, e in enumerate(entries, start=1):
        if not isinstance(e, dict) or not all(str(e.get(k) or "").strip() for k in ("rule", "match", "reason")):
            rep.err("K0", f"{path.name} entry {i}: needs non-empty rule, match and reason")
            continue
        rule, match = str(e["rule"]), str(e["match"])
        hits = [m for m in rep.errors.get(rule, []) if match in m]
        if not hits:
            rep.err("K1", f"{path.name} entry {i}: [{rule}] {match!r} no longer matches any error; remove it")
            continue
        rep.errors[rule] = [m for m in rep.errors[rule] if match not in m]
        if not rep.errors[rule]:
            del rep.errors[rule]
        for m in hits:
            rep.warn(f"known {rule}", f"{m}  <- {e['reason']}")


# ---------------------------------------------------------------- entry point
def validate(data_dir: Path, site_dir: Path, reports_dir: Path) -> tuple[Report, dict[str, list[Row]]]:
    rep = Report()
    data = load(data_dir, rep)
    check_keys_and_refs(data, rep)
    check_lineups(data.get("games", []), data.get("starts", []), "regular", rep)
    check_totals(data.get("games", []), data.get("starts", []), "home_bonus", "regular", rep)
    check_lineups(data.get("playoff_games", []), data.get("playoff_starts", []), "playoff", rep)
    check_totals(data.get("playoff_games", []), data.get("playoff_starts", []), "hfa_adjustment", "playoff", rep)
    check_schedule(data, rep)
    check_seasons(data, rep)
    check_playoffs(data, rep)
    check_owners(data, rep)
    check_awards(data, rep)
    check_transactions(data, rep)
    check_images(data, site_dir, rep)
    check_eligibility(data, load_corrections(data_dir / "corrections.yaml", data, rep), rep)
    check_needs_alias(reports_dir, rep)
    apply_known_issues(data_dir / "known_issues.yaml", rep)
    return rep, data


def _print(title: str, groups: dict[str, list[str]]) -> None:
    for rule in sorted(groups):
        msgs = groups[rule]
        print(f"{title} [{rule}] {len(msgs)}")
        for m in msgs[:MAX_SHOWN]:
            print(f"  {m}")
        if len(msgs) > MAX_SHOWN:
            print(f"  … and {len(msgs) - MAX_SHOWN} more")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Validate master CSVs (docs/schema.md, decisions.md §3/§5).")
    ap.add_argument("--data", type=Path, default=ROOT / "data")
    ap.add_argument("--site", type=Path, default=ROOT / "site")
    ap.add_argument("--reports", type=Path, default=ROOT / "reports")
    args = ap.parse_args(argv)
    rep, data = validate(args.data, args.site, args.reports)
    present = ", ".join(f"{k} {len(v)}" for k, v in data.items()) or "none"
    missing = [t for t in TABLES if t not in data]
    print(f"validate: tables loaded: {present}")
    if missing:
        print(f"validate: not present yet (treated as empty): {', '.join(missing)}")
    _print("WARNING", rep.warnings)
    _print("ERROR", rep.errors)
    print(f"validate: {rep.n_errors} errors, {sum(len(v) for v in rep.warnings.values())} warnings")
    return 1 if rep.n_errors else 0


if __name__ == "__main__":
    sys.exit(main())
