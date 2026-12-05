"""ESPN fantasy API: fetch league JSON, strip personal fields, save under data/raw/espn/, parse lineups and scores.

Phase 2d. The API is unofficial (it has moved before), so this module is the only place that knows the base URL and
field paths (docs/decisions.md §7). Cookies come only from the env vars ESPN_S2 and ESPN_SWID (GitHub Actions secrets,
or a gitignored .env locally); they are never printed or logged.

Usage:
  python -m ingest.espn status                         # are the cookies available? (never prints them)
  python -m ingest.espn season --season 2025           # -> data/raw/espn/2025/season.json
  python -m ingest.espn weeks --season 2025 --weeks 1-17   # -> data/raw/espn/2025/week-NN.json
  python -m ingest.espn draft --season 2026            # -> data/raw/espn/2026/draft.json + player-totals-2025.json

`draft` saves the season's draft (auction price and keeper flag per pick) and, for every drafted player, his full
previous-season fantasy total (all NFL weeks), which the keeper-cost formula needs: cost = ceil(previous total / 2)
(Kasey, 2026-12-04). ESPN can't hold the league's per-team budgets, so its keeper prices are adjusted ("fudged") to
balance; the ledger uses the formula (budget reconciliation, docs/decisions.md §3).

Failure modes are loud on purpose: 401/403 -> EspnAuthError ("refresh the cookies"); a non-JSON or reshaped response
-> EspnSchemaError. Tests use saved JSON only (no network).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

from ingest.common import RAW, ROOT

BASE_URL = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/"  # decisions §1 / §7
LEAGUE_ID = 959021
ESPN_DIR = RAW / "espn"
TIMEOUT = 30

# ESPN team id -> franchise_id (CLAUDE.md quick reference).
FRANCHISE = {1: "499", 2: "CC", 3: "NH", 4: "RM", 6: "Arms", 7: "BB", 9: "LM", 11: "BR"}
# ESPN lineupSlotId -> our slot (docs/schema.md "ESPN lineup slots"). 20 = bench, 21 = IR (not starts).
SLOT = {0: "QB", 2: "RB", 4: "WR", 5: "WRTE", 6: "TE", 16: "DST", 17: "K"}
FLEX_SLOT_ID = 23  # two per side -> FLEX1, FLEX2 in ESPN's entry order
LINEUP = ("QB", "RB", "WR", "WRTE", "TE", "FLEX1", "FLEX2", "DST", "K")
NOT_STARTING = {20, 21}
POSITION = {1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "DST"}  # player.defaultPositionId
PERSONAL_MEMBER_FIELDS = ("firstName", "lastName", "displayName", "notificationSettings")
GUID_RE = re.compile(r"\{[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}\}")


class EspnAuthError(RuntimeError):
    pass


class EspnSchemaError(RuntimeError):
    pass


# ---------------------------------------------------------------- cookies + HTTP
def _load_dotenv(path: Path = ROOT / ".env") -> None:
    """Minimal KEY=VALUE reader for a local, gitignored .env (no new dependency). Existing env vars win."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        key, sep, value = line.strip().partition("=")
        if sep and key and not key.startswith("#"):
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def cookies() -> dict[str, str]:
    _load_dotenv()
    s2, swid = os.environ.get("ESPN_S2"), os.environ.get("ESPN_SWID")
    if not s2 or not swid:
        raise EspnAuthError("ESPN_S2 and ESPN_SWID must be set (GitHub secrets, or a local .env); see docs/runbook")
    return {"espn_s2": s2, "SWID": swid}


def league_url(season: int) -> str:
    return f"{BASE_URL}seasons/{season}/segments/0/leagues/{LEAGUE_ID}"


def fetch_json(
    season: int, params: list[tuple[str, str]], session=None, headers: dict | None = None, check_league: bool = True
) -> dict:
    import requests

    http = session or requests
    extra = {"headers": headers} if headers else {}
    resp = http.get(league_url(season), params=params, cookies=cookies(), timeout=TIMEOUT, **extra)
    if resp.status_code in (401, 403):
        raise EspnAuthError(
            f"ESPN returned {resp.status_code}: the espn_s2/SWID cookies are missing or expired; refresh them"
        )
    resp.raise_for_status()
    try:
        data = resp.json()
    except ValueError as e:  # ESPN serves an HTML login page with 200 when cookies are bad
        raise EspnSchemaError("ESPN did not return JSON (login page?): refresh the cookies") from e
    if not isinstance(data, dict) or (check_league and data.get("id") != LEAGUE_ID):
        raise EspnSchemaError(f"unexpected response shape for league {LEAGUE_ID}: keys {sorted(data)[:10]}")
    return data


def season_params() -> list[tuple[str, str]]:
    return [("view", "mTeam"), ("view", "mMatchupScore"), ("view", "mSettings")]


def week_params(week: int) -> list[tuple[str, str]]:
    return [("view", "mBoxscore"), ("view", "mMatchupScore"), ("scoringPeriodId", str(week))]


def draft_params() -> list[tuple[str, str]]:
    return [("view", "mDraftDetail"), ("view", "mTeam"), ("view", "mSettings")]


def player_filter(espn_ids: list[int], stats_season: int | None = None, limit: bool = True) -> dict:
    """X-Fantasy-Filter header: just these players. With `stats_season`, also ask for that season's actual totals
    ("00<year>" = statSourceId 0 + season split, the form the community espn_api client uses for kona_playercard)."""
    players: dict = {"filterIds": {"value": sorted(espn_ids)}}
    if limit:
        players["limit"] = len(espn_ids)
    if stats_season is not None:
        players["filterStatsForTopScoringPeriodIds"] = {
            "value": 16,
            "additionalValue": [f"00{stats_season}", f"10{stats_season}"],
        }
    return {"X-Fantasy-Filter": json.dumps({"players": players})}


def totals_attempts(season: int, ids: list[int]) -> list[tuple[str, int, list[tuple[str, str]], dict]]:
    """Request shapes for the previous season's player totals, tried in order (ESPN's player endpoints are
    undocumented; the first plain kona_player_info request on the previous season's league returned HTTP 400)."""
    prev = season - 1
    return [
        ("kona_playercard on the draft season's league", season, [("view", "kona_playercard")],
         player_filter(ids, stats_season=prev, limit=False)),
        ("kona_playercard on the previous season's league", prev, [("view", "kona_playercard")],
         player_filter(ids, stats_season=prev, limit=False)),
        ("kona_player_info on the previous season's league", prev, [("view", "kona_player_info")],
         player_filter(ids, limit=False)),
    ]  # fmt: skip


# ---------------------------------------------------------------- privacy (CLAUDE.md: public repo)
def strip_personal(data: dict) -> dict:
    """Drop member names/handles/notification settings; replace every SWID GUID with member-N (by members order)."""
    members = data.get("members") or []
    alias = {m["id"]: f"member-{n}" for n, m in enumerate(members, start=1) if "id" in m}
    for m in members:
        for k in PERSONAL_MEMBER_FIELDS:
            m.pop(k, None)
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    text = GUID_RE.sub(lambda g: alias.get(g.group(0), "member-unknown"), text)
    return json.loads(text)


def save(data: dict, path: Path) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(strip_personal(data), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return path


# ---------------------------------------------------------------- parsing (pure; tested on saved JSON)
def _require(obj: dict, *keys: str, where: str) -> None:
    missing = [k for k in keys if k not in obj]
    if missing:
        raise EspnSchemaError(f"{where}: missing {missing}; the ESPN response shape changed")


def parse_schedule(data: dict) -> list[dict]:
    """One row per matchup: season, matchup period, sides, raw points by scoring period, total, adjustment."""
    _require(data, "seasonId", "schedule", where="season")
    rows = []
    for m in data["schedule"]:
        _require(m, "matchupPeriodId", "home", where=f"matchup {m.get('id')}")
        if "away" not in m:  # bye (shouldn't happen in this league)
            continue
        row = {
            "season": data["seasonId"],
            "espn_id": m["id"],
            "period": m["matchupPeriodId"],
            "tier": m.get("playoffTierType", "NONE"),
            "decided": m.get("winner", "UNDECIDED") != "UNDECIDED",  # HOME / AWAY / TIE once the matchup is final
        }
        for side in ("away", "home"):
            s = m[side]
            _require(s, "teamId", "totalPoints", where=f"matchup {m['id']} {side}")
            if s["teamId"] not in FRANCHISE:
                raise EspnSchemaError(f"matchup {m['id']}: unknown ESPN team id {s['teamId']}")
            row[f"{side}_franchise"] = FRANCHISE[s["teamId"]]
            row[f"{side}_total"] = s["totalPoints"]
            row[f"{side}_adjustment"] = s.get("adjustment", 0)
            row[f"{side}_by_period"] = {int(k): v for k, v in (s.get("pointsByScoringPeriod") or {}).items()}
        rows.append(row)
    return rows


def parse_lineups(data: dict, week: int) -> list[dict]:
    """Starts for every matchup in scoring period `week` (mBoxscore). Fails unless each side has exactly 9 slots."""
    _require(data, "seasonId", "schedule", where=f"week {week}")
    out = []
    for m in data["schedule"]:
        if m.get("matchupPeriodId") != week or "away" not in m:
            continue
        for side in ("away", "home"):
            s = m[side]
            roster = s.get("rosterForCurrentScoringPeriod")
            if roster is None:
                raise EspnSchemaError(f"week {week} matchup {m.get('id')} {side}: no rosterForCurrentScoringPeriod")
            flex = 0
            slots = []
            for e in roster.get("entries", []):
                _require(e, "lineupSlotId", "playerPoolEntry", where=f"week {week} {side} entry")
                sid = e["lineupSlotId"]
                if sid in NOT_STARTING:
                    continue
                if sid == FLEX_SLOT_ID:
                    flex += 1
                    slot = f"FLEX{flex}"
                elif sid in SLOT:
                    slot = SLOT[sid]
                else:
                    raise EspnSchemaError(f"week {week} {side}: unknown lineupSlotId {sid}; add it to SLOT")
                ppe = e["playerPoolEntry"]
                player = ppe.get("player") or {}
                _require(player, "id", "fullName", where=f"week {week} {side} player")
                slots.append(slot)
                out.append(
                    {
                        "season": data["seasonId"],
                        "week": week,
                        "franchise_id": FRANCHISE[s["teamId"]],
                        "side": side,
                        "slot": slot,
                        "espn_player_id": player["id"],
                        "full_name": player["fullName"],
                        "position": POSITION.get(player.get("defaultPositionId")),
                        "points": ppe.get("appliedStatTotal"),
                    }
                )
            # An empty slot (owner started nobody there) is real data, not a format change: record it with no player
            # and 0 points. A duplicated slot, though, means we misread the response.
            dupes = sorted(x for x in set(slots) if slots.count(x) > 1)
            if dupes:
                raise EspnSchemaError(f"week {week} {side} ({FRANCHISE[s['teamId']]}): duplicate slots {dupes}")
            for slot in LINEUP:
                if slot not in slots:
                    out.append(
                        {
                            "season": data["seasonId"],
                            "week": week,
                            "franchise_id": FRANCHISE[s["teamId"]],
                            "side": side,
                            "slot": slot,
                            "espn_player_id": None,
                            "full_name": None,
                            "position": None,
                            "points": 0,
                            "empty": True,
                        }  # fmt: skip
                    )
    return out


# ---------------------------------------------------------------- CLI
def parse_draft(data: dict) -> list[dict]:
    """One row per draft pick: overall pick, franchise, ESPN player id, price (bidAmount), keeper flag. Empty when
    the response has no draft (the view wasn't requested, or the draft hasn't happened)."""
    _require(data, "draftDetail", where="draft")
    rows = []
    for p in data["draftDetail"].get("picks") or []:
        _require(p, "playerId", "teamId", "bidAmount", "keeper", where="draft pick")
        if p["teamId"] not in FRANCHISE:
            raise EspnSchemaError(f"draft pick: unknown ESPN team id {p['teamId']}")
        rows.append({"pick": p.get("overallPickNumber"), "franchise_id": FRANCHISE[p["teamId"]],
                     "espn_id": p["playerId"], "price": p["bidAmount"], "keeper": bool(p["keeper"])})  # fmt: skip
    return rows


def parse_season_totals(data: dict, season: int) -> dict[int, float]:
    """kona_player_info response -> ESPN player id: full-season applied total for `season` (actual stats,
    statSourceId 0; season split, statSplitTypeId 0). Players with no stats that season are left out."""
    _require(data, "players", where="player totals")
    out = {}
    for entry in data["players"]:
        player = entry.get("player") or {}
        for s in player.get("stats") or []:
            if s.get("seasonId") == season and s.get("statSourceId") == 0 and s.get("statSplitTypeId") == 0:
                out[entry["id"]] = s.get("appliedTotal", 0.0)
    return out


def fetch_draft(season: int) -> list[Path]:
    """draft.json for `season` + player-totals-<season-1>.json for every drafted player."""
    data = fetch_json(season, draft_params())
    picks = parse_draft(data)  # fail before saving if the shape is wrong
    if not picks:
        raise EspnSchemaError(f"{season}: ESPN returned no draft picks")
    written = [save(data, ESPN_DIR / str(season) / "draft.json")]
    prev = season - 1
    ids = sorted({p["espn_id"] for p in picks})
    import requests

    for label, url_season, params, headers in totals_attempts(season, ids):
        try:
            totals = fetch_json(url_season, params, headers=headers, check_league=False)
            found = parse_season_totals(totals, prev)
        except (requests.HTTPError, EspnSchemaError) as e:
            print(f"espn: {prev} totals via {label}: failed ({e})", flush=True)
            continue
        if not found:
            print(f"espn: {prev} totals via {label}: no {prev} season totals in the response", flush=True)
            continue
        written.append(save(totals, ESPN_DIR / str(season) / f"player-totals-{prev}.json"))
        print(f"espn: {season} draft: {len(picks)} picks ({sum(p['keeper'] for p in picks)} keepers); "
              f"{prev} totals for {len(found)} of {len(ids)} players via {label}", flush=True)  # fmt: skip
        break
    else:
        # The draft is still saved: auction prices are the part only ESPN has.
        print(f"espn: WARNING: no {prev} player totals from any request shape; saved the draft only", flush=True)
    return written


def fetch_weeks(season: int, weeks: list[int]) -> list[Path]:
    """Fetch and save week-NN.json for each scoring period (a week with no matchups is skipped, not saved)."""
    written = []
    for w in weeks:
        data = fetch_json(season, week_params(w))
        rows = parse_lineups(data, w)  # fail before saving if the shape is wrong
        if not rows:
            print(f"espn: week {w} has no matchups in {season}; nothing saved", flush=True)
            continue
        path = save(data, ESPN_DIR / str(season) / f"week-{w:02d}.json")
        empty = [f"{r['franchise_id']} {r['slot']}" for r in rows if r.get("empty")]
        note = f"; empty slots: {', '.join(empty)}" if empty else ""
        print(f"espn: wrote {path.relative_to(ROOT)} ({len(rows)} slots{note})", flush=True)
        written.append(path)
    return written


def _weeks(spec: str) -> list[int]:
    out: list[int] = []
    for part in spec.split(","):
        a, _, b = part.partition("-")
        out += list(range(int(a), int(b or a) + 1))
    return out


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Fetch ESPN league JSON into data/raw/espn/ (personal fields stripped).")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("status")
    p = sub.add_parser("season")
    p.add_argument("--season", type=int, required=True)
    p = sub.add_parser("weeks")
    p.add_argument("--season", type=int, required=True)
    p.add_argument("--weeks", required=True, help="e.g. 1-17 or 1,3,5")
    p = sub.add_parser("draft")
    p.add_argument("--season", type=int, required=True)
    args = ap.parse_args(argv)
    try:
        if args.cmd == "status":
            cookies()
            print("espn: ESPN_S2 and ESPN_SWID are set")
        elif args.cmd == "draft":
            for path in fetch_draft(args.season):
                print(f"espn: wrote {path.relative_to(ROOT)}")
        elif args.cmd == "season":
            path = save(fetch_json(args.season, season_params()), ESPN_DIR / str(args.season) / "season.json")
            print(f"espn: wrote {path.relative_to(ROOT)}")
        else:
            fetch_weeks(args.season, _weeks(args.weeks))
    except (EspnAuthError, EspnSchemaError) as e:
        print(f"espn: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
