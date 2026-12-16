"""Build the `players` table from Drive's Player_Index plus every starter in the saved ESPN weekly JSON.

One builder owns `data/players.csv` (called by `ingest.drive`), so no importer edits another's rows
(Kasey, 2026-12-03):

  source=drive  every Player_Index row (player_id = slug of the name, `-2`, `-3`… for repeats).
  espn_id       ESPN's player id, linked to a Drive row when the names are the same (ignoring case, punctuation and
                "D/ST" vs "DST") and so are the positions, or through data/espn_links.yaml (players ESPN spells
                differently). Linked rows take ESPN's spelling only for espn_links.yaml; exact matches keep the Drive
                name. A link already in the committed players.csv is kept (`previous`) when ESPN later renames the
                player ("Anthony Richardson" -> "Anthony Richardson Sr.", Kasey 2026-12-16), with the same player_id
                and name as before.
  source=espn   an ESPN starter with no Drive row (2025 rookies, veterans first started in 2025+), or a player in a
                saved ESPN draft (`draft.json`, named from the `player-totals-*.json` beside it) who never started:
                the budget ledger (ingest/budgets.py) names every keeper, auction and rookie pick.

Never guessed (CLAUDE.md): an ESPN starter whose name matches two Drive rows, or who looks like a variant of an
existing player (same position, surname and first initial), stops the build until data/espn_links.yaml says which
it is. The error carries the questions (`PlayerIdentityError.questions`); the weekly PR lists them as checkboxes and
ticking one adds the link (ingest/resolve.py).
"""

from __future__ import annotations

import json
import re
from pathlib import Path

import yaml

from ingest import espn
from ingest.common import DATA, RAW, norm, read_table, slug

# Drafted ESPN ids no saved file names (cut before week 1): id -> (name, position) (Kasey, 2026-12-04).
ESPN_NAMES = {4432775: ("Dont'e Thornton Jr.", "WR")}  # RM's $1 pick in the 2025 auction
LINKS = DATA / "espn_links.yaml"
DISTINCT = "distinct"  # player_id in espn_links.yaml for "a different person from the look-alike"
SUFFIX_RE = re.compile(r",?\s+(Jr\.?|Sr\.?|II|III|IV|V)$")


class PlayerIdentityError(RuntimeError):
    def __init__(self, message: str, questions: list[dict] | None = None):
        super().__init__(message)
        self.questions = questions or []


def load_links(path: Path = LINKS) -> tuple[dict[int, str], set[int]]:
    """data/espn_links.yaml: a list of {espn_id, player_id, espn_name, reason, source}; player_id `distinct` means a
    different person from the existing player he looks like. Returns (ESPN id -> player_id, distinct ESPN ids)."""
    entries = yaml.safe_load(path.read_text(encoding="utf-8")) if path.exists() else []
    links: dict[int, str] = {}
    distinct: set[int] = set()
    for e in entries or []:
        if not isinstance(e, dict) or not isinstance(e.get("espn_id"), int) or not e.get("player_id"):
            raise PlayerIdentityError(f"{path.name}: each entry needs an integer espn_id and a player_id: {e}")
        if not e.get("reason") or not e.get("source"):
            raise PlayerIdentityError(f"{path.name}: ESPN {e['espn_id']} needs a reason and a source")
        if e["espn_id"] in links or e["espn_id"] in distinct:
            raise PlayerIdentityError(f"{path.name}: ESPN {e['espn_id']} is listed twice")
        if e["player_id"] == DISTINCT:
            distinct.add(e["espn_id"])
        else:
            links[e["espn_id"]] = e["player_id"]
    return links, distinct


def load_previous(path: Path) -> dict[int, tuple[str, str]]:
    """ESPN id -> (player_id, source) in a players.csv written by an earlier build (none if it doesn't exist)."""
    if not path.exists():
        return {}
    return {int(r["espn_id"]): (r["player_id"], r["source"]) for r in read_table(path) if r["espn_id"]}


def name_key(name: str) -> str:
    return norm(name.replace("D/ST", "DST"))


def _surname_initial(name: str) -> tuple[str, str]:
    parts = SUFFIX_RE.sub("", name).split()
    return norm(parts[-1]), norm(parts[0])[:1]


def espn_starters(espn_dir: Path = RAW / "espn") -> dict[int, dict]:
    """ESPN id -> {full_name, position} for everyone who started in a saved week file; the latest name wins."""
    out: dict[int, dict] = {}
    for path in sorted(espn_dir.glob("*/week-*.json")):
        week = int(path.stem.split("-")[1])
        for r in espn.parse_lineups(json.loads(path.read_text(encoding="utf-8")), week):
            if r["espn_player_id"] is None:  # empty slot
                continue
            if r["position"] is None:
                raise PlayerIdentityError(f"{path.name}: {r['full_name']} has an unknown ESPN position")
            out[r["espn_player_id"]] = {"full_name": r["full_name"], "position": r["position"]}
    return out


def espn_drafted(espn_dir: Path = RAW / "espn") -> dict[int, dict]:
    """ESPN id -> {full_name, position} for every player picked in a saved draft, named from the player-totals file
    saved with it or, failing that, the season's week files (rosters include the bench)."""
    out: dict[int, dict] = {}
    for path in sorted(espn_dir.glob("*/draft.json")):
        picked = {r["espn_id"] for r in espn.parse_draft(json.loads(path.read_text(encoding="utf-8")))}
        for src in sorted(path.parent.glob("player-totals-*.json")) + sorted(path.parent.glob("week-*.json")):
            for pl in _pool_players(json.loads(src.read_text(encoding="utf-8"))):
                if pl.get("id") in picked and pl.get("fullName"):
                    pos = espn.POSITION.get(pl.get("defaultPositionId"))
                    if pos is None:
                        raise PlayerIdentityError(f"{src.name}: {pl['fullName']} has an unknown ESPN position")
                    out.setdefault(pl["id"], {"full_name": pl["fullName"], "position": pos})
        for eid in picked - out.keys():
            if eid in ESPN_NAMES:
                out[eid] = {"full_name": ESPN_NAMES[eid][0], "position": ESPN_NAMES[eid][1]}
    return out


def _pool_players(data: dict):
    """Every `player` object in a player-totals file (players[]) or a week file (each side's roster, bench too)."""
    for p in data.get("players", []):
        yield p.get("player") or {}
    for m in data.get("schedule", []):
        for side in ("away", "home"):
            for e in ((m.get(side) or {}).get("rosterForCurrentScoringPeriod") or {}).get("entries", []):
                yield (e.get("playerPoolEntry") or {}).get("player") or {}


def build(
    drive_rows: list[dict], espn_dir: Path = RAW / "espn", links: Path = LINKS, previous: Path | None = None
) -> list[dict]:
    """drive_rows: {player_id, full_name, position} from Player_Index. previous: the committed players.csv, whose ESPN
    links are kept when ESPN renames a player. Returns the full players table."""
    rows = {r["player_id"]: {**r, "espn_id": None, "source": "drive"} for r in drive_rows}
    link, distinct = load_links(links)
    prev = load_previous(previous) if previous else {}
    reserved = {pid for pid, _ in prev.values()}  # a new player never takes an id that an earlier one had
    by_key: dict[str, list[str]] = {}
    for pid, r in rows.items():
        by_key.setdefault(name_key(r["full_name"]), []).append(pid)
    questions = []
    found = {**espn_drafted(espn_dir), **espn_starters(espn_dir)}  # a starter's name wins

    def add(pid: str, eid: int, name: str, pos: str) -> None:
        rows[pid] = {"player_id": pid, "full_name": name, "position": pos, "espn_id": eid, "source": "espn"}

    def ask(eid: int, name: str, pos: str, candidates: list[str], why: str) -> None:
        named = [{"player_id": c, "full_name": rows[c]["full_name"]} for c in candidates]
        questions.append({"espn_id": eid, "name": name, "position": pos, "why": why, "candidates": named})

    for eid, p in sorted(found.items()):
        name, pos = p["full_name"], p["position"]
        if eid in link:
            pid = link[eid]
            if pid not in rows:
                raise PlayerIdentityError(f"{links.name}: ESPN {eid} {name} is linked to {pid}, who isn't a player")
            rows[pid].update(full_name=name, espn_id=eid)
            continue
        if eid in prev:
            pid, source = prev[eid]
            if source == "drive" and pid in rows:
                rows[pid]["espn_id"] = eid
                continue
            if source == "espn" and pid not in rows:
                add(pid, eid, name, pos)
                continue
        if eid not in distinct:
            same = [pid for pid in by_key.get(name_key(name), []) if rows[pid]["position"] == pos]
            if len(same) == 1:
                rows[same[0]]["espn_id"] = eid
                continue
            if len(same) > 1:
                ask(eid, name, pos, same, "matches several players")
                continue
            variants = [
                pid
                for pid, r in rows.items()
                if r["source"] == "drive"
                and r["position"] == pos
                and _surname_initial(r["full_name"]) == _surname_initial(name)
            ]
            if variants:
                ask(eid, name, pos, variants, "may be")
                continue
        pid, n = slug(name), 2
        while pid in rows or pid in reserved:
            pid, n = f"{slug(name)}-{n}", n + 1
        add(pid, eid, name, pos)
    if questions:
        lines = [f"ESPN {q['espn_id']} {q['name']} ({q['position']}) {q['why']} "
                 f"{[c['player_id'] for c in q['candidates']]}" for q in questions]  # fmt: skip
        raise PlayerIdentityError(
            "player identity needs Kasey (tick the boxes on the ingest PR, or add to data/espn_links.yaml):\n  "
            + "\n  ".join(lines),
            questions,
        )
    return list(rows.values())
