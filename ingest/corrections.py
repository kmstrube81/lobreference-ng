"""Apply data/corrections.yaml to imported tables (CLAUDE.md: every fix lives there, with reason + source).

Each data-fix entry states the value it expects to find (`from`) and the value to write (`to`). If the imported value
isn't `from`, the importer stops: the source changed or the correction is wrong, and a human should look.
Entry types (docs/schema.md "Corrections file"):

  position_exception   read by validation only (slot eligibility); importers skip it
  game_final           {table: games|playoff_games, game_id, side: away|home, from, to}: the recorded final score
  playoff_swap_sides   {game_id}: swap home/away for a playoff game, with its seeds, finals and starts
  playoff_seed         {game_id, side: away|home, from, to}
  start_points         {table: starts|playoff_starts, source_ref, from, to}: one start's points, found by its raw ID
  start_player         {table: starts|playoff_starts, source_ref, from, to}: who made that start (player_ids)
  start_game           {table: starts|playoff_starts, source_ref, from, to}: the game_id a start belongs to (filed
                       under the wrong game); side and slot stay
  award_votes_drop     {season, award, nominee, count}: remove a nominee's votes that were recorded in error (count
                       = how many rows are expected)
  franchise_field      {franchise_id, field: location|stadium, from, to}: a franchise's current home, when the
                       Drive Team_Index is out of date (it stopped being maintained)
"""

from __future__ import annotations

from pathlib import Path

import yaml

from ingest.common import DATA

CORRECTIONS = DATA / "corrections.yaml"
IMPORTER_TYPES = {
    "game_final", "playoff_swap_sides", "playoff_seed", "start_points", "start_player", "start_game",
    "award_votes_drop", "franchise_field",
}  # fmt: skip
FRANCHISE_FIELDS = {"location", "stadium"}
VALIDATION_TYPES = {"position_exception"}
KNOWN_TYPES = IMPORTER_TYPES | VALIDATION_TYPES


class CorrectionError(RuntimeError):
    pass


def load(path: Path = CORRECTIONS) -> list[dict]:
    if not path.exists():
        return []
    entries = yaml.safe_load(path.read_text(encoding="utf-8")) or []
    if not isinstance(entries, list):
        raise CorrectionError(f"{path.name}: top level must be a list")
    return entries


def _game(tables: dict[str, list[dict]], table: str, game_id: int) -> dict:
    for g in tables.get(table, []):
        if g["game_id"] == game_id:
            return g
    raise CorrectionError(f"{table} game {game_id} not found")


def _expect(entry: dict, actual, label: str) -> None:
    if actual != entry["from"]:
        raise CorrectionError(f"{label}: expected {entry['from']!r}, found {actual!r} ({entry['reason']})")


def apply(tables: dict[str, list[dict]], entries: list[dict], log) -> int:
    """Apply importer corrections in file order; log one line per change. Returns how many were applied."""
    applied = 0
    for e in entries:
        kind = e.get("type")
        if kind not in IMPORTER_TYPES:
            continue
        if kind == "game_final":
            g = _game(tables, e["table"], e["game_id"])
            col = f"{e['side']}_final"
            _expect(e, g[col], f"{e['table']} game {e['game_id']} {col}")
            g[col] = e["to"]
            log(f"correction: {e['table']} game {e['game_id']} {col} {e['from']} -> {e['to']} ({e['reason']})")
        elif kind == "playoff_seed":
            g = _game(tables, "playoff_games", e["game_id"])
            col = f"{e['side']}_seed"
            _expect(e, g[col], f"playoff game {e['game_id']} {col}")
            g[col] = e["to"]
            log(f"correction: playoff game {e['game_id']} {col} {e['from']} -> {e['to']} ({e['reason']})")
        elif kind in ("start_points", "start_player", "start_game"):
            hits = [s for s in tables.get(e["table"], []) if s.get("source_ref") == e["source_ref"]]
            if len(hits) != 1:
                raise CorrectionError(f"{e['table']} {e['source_ref']}: found {len(hits)} starts, expected 1")
            col = {"start_points": "points", "start_player": "player_id", "start_game": "game_id"}[kind]
            _expect(e, hits[0][col], f"{e['table']} {e['source_ref']} {col}")
            hits[0][col] = e["to"]
            if kind != "start_points":
                what = "player" if kind == "start_player" else "game"
                log(f"correction: {e['table']} {e['source_ref']} {what} {e['from']} -> {e['to']} ({e['reason']})")
                applied += 1
                continue
            log(f"correction: {e['table']} {e['source_ref']} ({hits[0]['player_id']}) points {e['from']} -> {e['to']} "
                f"({e['reason']})")  # fmt: skip
        elif kind == "award_votes_drop":
            votes = tables.get("award_votes", [])
            key = (e["season"], e["award"], e["nominee"])
            hits = [v for v in votes if (v["season"], v["award"], v["nominee"]) == key]
            if len(hits) != e["count"]:
                raise CorrectionError(f"award_votes {key}: expected {e['count']} rows, found {len(hits)}")
            tables["award_votes"] = [v for v in votes if (v["season"], v["award"], v["nominee"]) != key]
            log(f"correction: award_votes {e['season']} {e['award']} {e['nominee']}: {len(hits)} votes dropped "
                f"({e['reason']})")  # fmt: skip
        elif kind == "franchise_field":
            if e["field"] not in FRANCHISE_FIELDS:
                raise CorrectionError(f"franchise_field: field must be one of {sorted(FRANCHISE_FIELDS)}")
            rows = [f for f in tables.get("franchises", []) if f["franchise_id"] == e["franchise_id"]]
            if len(rows) != 1:
                raise CorrectionError(f"franchise {e['franchise_id']} not found")
            _expect(e, rows[0][e["field"]], f"franchise {e['franchise_id']} {e['field']}")
            rows[0][e["field"]] = e["to"]
            log(f"correction: franchise {e['franchise_id']} {e['field']} {e['from']!r} -> {e['to']!r} ({e['reason']})")
        elif kind == "playoff_swap_sides":
            g = _game(tables, "playoff_games", e["game_id"])
            for a, b in (("away_side", "home_side"), ("away_seed", "home_seed"), ("away_final", "home_final")):
                g[a], g[b] = g[b], g[a]
            if g["hfa_adjustment"]:
                raise CorrectionError(f"playoff game {e['game_id']}: swapping sides with HFA {g['hfa_adjustment']}")
            for s in tables.get("playoff_starts", []):
                if s["game_id"] == e["game_id"]:
                    s["side"] = "home" if s["side"] == "away" else "away"
            log(f"correction: playoff game {e['game_id']} home/away swapped, now {g['away_side']} @ {g['home_side']} "
                f"({e['reason']})")  # fmt: skip
        applied += 1
    return applied
