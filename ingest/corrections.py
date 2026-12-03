"""Apply data/corrections.yaml to imported tables (CLAUDE.md: every fix lives there, with reason + source).

Each data-fix entry states the value it expects to find (`from`) and the value to write (`to`). If the imported value
isn't `from`, the importer stops: the source changed or the correction is wrong, and a human should look.
Entry types (docs/schema.md "Corrections file"):

  position_exception   read by validation only (slot eligibility); importers skip it
  game_final           {table: games|playoff_games, game_id, side: away|home, from, to}: the recorded final score
  playoff_swap_sides   {game_id}: swap home/away for a playoff game, with its seeds, finals and starts
  playoff_seed         {game_id, side: away|home, from, to}
"""

from __future__ import annotations

from pathlib import Path

import yaml

from ingest.common import DATA

CORRECTIONS = DATA / "corrections.yaml"
IMPORTER_TYPES = {"game_final", "playoff_swap_sides", "playoff_seed"}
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
