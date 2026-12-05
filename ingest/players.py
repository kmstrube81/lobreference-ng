"""Build the `players` table from Drive's Player_Index plus every starter in the saved ESPN weekly JSON.

One builder owns `data/players.csv` (called by `ingest.drive`), so no importer edits another's rows
(Kasey, 2026-12-03):

  source=drive  every Player_Index row (player_id = slug of the name, `-2`, `-3`… for repeats).
  espn_id       ESPN's player id, linked to a Drive row when the names are the same (ignoring case, punctuation and
                "D/ST" vs "DST") and so are the positions, or through ESPN_LINKS (players ESPN spells differently).
                Linked rows take ESPN's spelling only for ESPN_LINKS; exact matches keep the Drive name.
  source=espn   an ESPN starter with no Drive row (2025 rookies, veterans first started in 2025+), or a player in a
                saved ESPN draft (`draft.json`, named from the `player-totals-*.json` beside it) who never started:
                the budget ledger (ingest/budgets.py) names every keeper, auction and rookie pick.

Never guessed (CLAUDE.md): an ESPN starter whose name matches two Drive rows, or who looks like a variant of an
existing player (same position, surname and first initial), stops the build until ESPN_LINKS or ESPN_DISTINCT says
which it is.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from ingest import espn
from ingest.common import RAW, norm, slug

# ESPN id -> player_id for players ESPN names differently from Player_Index (Kasey, 2026-12-03: link them and use
# ESPN's spelling as the display name).
ESPN_LINKS = {
    3042519: "aaron-jones",  # Aaron Jones Sr.
    4379399: "james-cook",  # James Cook III
    4360248: "kyle-pitts",  # Kyle Pitts Sr.
    12483: "matt-stafford",  # Matthew Stafford
    4241372: "marquise-brown",  # Hollywood Brown (workbook "Mar. Brown")
    4034949: "eddie-pineiro",  # Eddy Pineiro
    3126486: "deebo-samuel",  # Deebo Samuel Sr. (2026 pull; Kasey 2026-12-04)
    4360635: "chigoziem-okonkwo",  # Chig Okonkwo (2026 pull; Kasey 2026-12-04)
    4678008: "jonathan-brooks",  # Jonathon Brooks: LM's 2024 rookie (Drive spelling), kept by LM in the 2024 ESPN draft
}
# Drafted ESPN ids no saved file names (cut before week 1): id -> (name, position) (Kasey, 2026-12-04).
ESPN_NAMES = {4432775: ("Dont'e Thornton Jr.", "WR")}  # RM's $1 pick in the 2025 auction
# ESPN ids confirmed to be a different person from a same-surname, same-initial player already in Player_Index.
ESPN_DISTINCT: set[int] = {
    4819231,  # Kaleb Johnson (2025 rookie RB), not Kerryon Johnson
}
SUFFIX_RE = re.compile(r",?\s+(Jr\.?|Sr\.?|II|III|IV|V)$")


class PlayerIdentityError(RuntimeError):
    pass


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


def build(drive_rows: list[dict], espn_dir: Path = RAW / "espn") -> list[dict]:
    """drive_rows: {player_id, full_name, position} from Player_Index. Returns the full players table."""
    rows = {r["player_id"]: {**r, "espn_id": None, "source": "drive"} for r in drive_rows}
    by_key: dict[str, list[str]] = {}
    for pid, r in rows.items():
        by_key.setdefault(name_key(r["full_name"]), []).append(pid)
    problems = []
    found = {**espn_drafted(espn_dir), **espn_starters(espn_dir)}  # a starter's name wins
    for eid, p in sorted(found.items()):
        name, pos = p["full_name"], p["position"]
        if eid in ESPN_LINKS:
            pid = ESPN_LINKS[eid]
            rows[pid].update(full_name=name, espn_id=eid)
            continue
        same = [pid for pid in by_key.get(name_key(name), []) if rows[pid]["position"] == pos]
        if len(same) == 1:
            rows[same[0]]["espn_id"] = eid
            continue
        if len(same) > 1:
            problems.append(f"ESPN {eid} {name} ({pos}) matches several players: {same}")
            continue
        variants = [
            pid
            for pid, r in rows.items()
            if r["source"] == "drive"
            and r["position"] == pos
            and _surname_initial(r["full_name"]) == _surname_initial(name)
        ]
        if variants and eid not in ESPN_DISTINCT:
            problems.append(f"ESPN {eid} {name} ({pos}) may be {variants}: add to ESPN_LINKS or ESPN_DISTINCT")
            continue
        pid, n = slug(name), 2
        while pid in rows:
            pid, n = f"{slug(name)}-{n}", n + 1
        rows[pid] = {"player_id": pid, "full_name": name, "position": pos, "espn_id": eid, "source": "espn"}
    if problems:
        raise PlayerIdentityError("player identity needs Kasey:\n  " + "\n  ".join(problems))
    return list(rows.values())
