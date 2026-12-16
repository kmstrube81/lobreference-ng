"""Weekly ESPN ingest (Phase 5a): decide what to fetch, then summarise what changed for the pull request.

Run by the scheduled ingest workflow (.github/workflows/ingest.yml), Tuesdays and Fridays, September to January:

  python -m ingest.weekly fetch [--season 2026]   # season.json, finished weeks, and the draft once it's done
  python -m ingest.weekly summary --before DIR    # markdown PR body: games, corrections, standings, validation

`fetch` decides from ESPN's own season.json, so the workflow needs no week numbers:
- season: the current year from July on, the previous year in January to June (the league's season runs from the
  draft, the day after Labor Day, to week 18 in early January; Kasey, 2026-12-05).
- weeks: every week whose matchups ESPN marks final (`winner`) that isn't saved yet, plus the latest final week
  again, so the Friday run picks up ESPN's stat corrections for the week that ended on Monday.
- draft: once ESPN says the draft is done and data/raw/espn/<season>/draft.json isn't saved yet.
A season ESPN doesn't have yet (the league isn't renewed) is a no-op, not a failure.

`summary` compares the master CSVs saved before the run (--before) with data/ after `ingest.drive`: games added,
existing results that changed, start points that changed (stat corrections), the season's standings before and after
(both built by build.build, so the standings rules are the site's, decisions §3), rows added to the other tables
(trades and budget rows, award votes in full; the rest as counts), lines changed in docs/reconciliation/ (copied to
--before/recon by the workflow; e.g. the ESPN vs workbook starts report), validation warnings and errors, and
reports/needs_alias.csv; and, when the import stopped on a player it can't match, checkboxes to answer it from the
PR (ingest/resolve.py).
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import difflib
import json
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

from ingest import espn
from ingest.common import DATA, REPORTS, ROOT

FETCH_LOG = REPORTS / "weekly" / "fetch.json"  # gitignored; read by `summary` and the workflow
MAX_LISTED = 40


# ---------------------------------------------------------------- fetch
def season_for(today: dt.date) -> int:
    return today.year if today.month >= 7 else today.year - 1


def final_weeks(season_data: dict) -> list[int]:
    """Matchup periods whose every matchup is decided, in order."""
    rows = espn.parse_schedule(season_data)
    periods = {r["period"] for r in rows}
    return sorted(p for p in periods if all(r["decided"] for r in rows if r["period"] == p))


def weeks_to_fetch(final: list[int], saved: set[int]) -> list[int]:
    if not final:
        return []
    return sorted((set(final) - saved) | {max(final)})


def draft_due(season_data: dict, season_dir: Path) -> bool:
    return bool((season_data.get("draftDetail") or {}).get("drafted")) and not (season_dir / "draft.json").exists()


def fetch(season: int) -> dict:
    import requests

    season_dir = espn.ESPN_DIR / str(season)
    log = {"season": season, "weeks": [], "draft": False, "note": ""}
    try:
        data = espn.fetch_json(season, espn.season_params())
    except requests.HTTPError as e:
        if e.response is not None and e.response.status_code == 404:
            log["note"] = f"ESPN has no {season} season for the league yet (not renewed?); nothing fetched"
            return log
        raise
    espn.save(data, season_dir / "season.json")
    print(f"espn: wrote {(season_dir / 'season.json').relative_to(ROOT)}", flush=True)
    if draft_due(data, season_dir):
        for path in espn.fetch_draft(season):
            print(f"espn: wrote {path.relative_to(ROOT)}", flush=True)
        log["draft"] = True
    final = final_weeks(data)
    saved = {int(p.stem[5:]) for p in season_dir.glob("week-*.json")}
    log["weeks"] = weeks_to_fetch(final, saved)
    espn.fetch_weeks(season, log["weeks"])
    if not final:
        log["note"] = f"no {season} week is final on ESPN yet"
    return log


# ---------------------------------------------------------------- summary
def _read(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with path.open(encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def _games(data: Path) -> dict[tuple, dict]:
    """Regular-season and playoff games keyed by what identifies them (game_id is a row number, so it can shift)."""
    out = {}
    for g in _read(data / "games.csv"):
        g["kind"] = "reg"
        out[("reg", g["season"], g["week"], g["away_franchise"], g["home_franchise"])] = g
    for g in _read(data / "playoff_games.csv"):
        g["kind"] = "post"
        out[("post", g["season"], g["week"], g["type_code"], g["away_side"], g["home_side"])] = g
    return out


def _starts(data: Path) -> dict[tuple, dict]:
    keys = {}
    for k, g in _games(data).items():
        keys[(g["kind"], g["game_id"])] = k
    out = {}
    for kind, name in (("reg", "starts.csv"), ("post", "playoff_starts.csv")):
        for s in _read(data / name):
            out[(keys[(kind, s["game_id"])], s["side"], s["slot"])] = s
    return out


def _teams(g: dict) -> tuple[str, str]:
    return (g.get("away_franchise") or g["away_side"], g.get("home_franchise") or g["home_side"])


def _game_line(g: dict) -> str:
    away, home = _teams(g)
    where = f"week {g['week']}" + (f" (playoff type {g['type_code']})" if g["kind"] == "post" else "")
    return f"{g['season']} {where}: {away} {g['away_final']} @ {home} {g['home_final']}"


def _cap(lines: list[str]) -> list[str]:
    more = len(lines) - MAX_LISTED
    return lines[:MAX_LISTED] + ([f"- … and {more} more"] if more > 0 else [])


def _standings(data: Path, season: str) -> dict[str, dict]:
    with tempfile.TemporaryDirectory() as out:
        subprocess.run([sys.executable, "-m", "build.build", "--data", str(data), "--out", out], cwd=ROOT,
                       check=True, capture_output=True)  # fmt: skip
        path = Path(out) / "data" / "seasons" / f"{season}.json"
        if not path.exists():
            return {}
        s = json.loads(path.read_text(encoding="utf-8"))
    names = {t["franchise_id"]: t.get("team_name", t["franchise_id"]) for t in s.get("teams", [])}
    return {r["franchise_id"]: {**r, "name": names.get(r["franchise_id"], r["franchise_id"])} for r in s["standings"]}


def _record(r: dict | None) -> str:
    if not r:
        return "—"
    ties = f"-{r['ties']}" if r.get("ties") else ""
    return f"{r['wins']}-{r['losses']}{ties}, {r['pf']} PF"


RECON = ROOT / "docs" / "reconciliation"
ROW_TABLES = {"games", "starts", "playoff_games", "playoff_starts"}  # listed above by game
ID_COLS = {"transaction_id", "vote_id", "game_id"}  # row numbers: ignored when comparing rows


def _rows(path: Path) -> Counter:
    return Counter(tuple((k, v) for k, v in r.items() if k not in ID_COLS) for r in _read(path))


def _join(cell: str) -> str:
    return ", ".join(x.strip() for x in cell.split("|") if x.strip())


def _trade_side(r: dict, side: str) -> str:
    parts = [_join(r[f"{side}_players"]), f"${r[f'{side}_cash']}" if r[f"{side}_cash"] else "",
             _join(r[f"{side}_picks"])]  # fmt: skip
    return f"{r[side]} ({'; '.join(x for x in parts if x) or 'nothing'})"


def _table_changes(before: Path) -> list[str]:
    """Rows added / removed in the other master tables: transactions and award votes in full, the rest as counts."""
    out = []
    for path in sorted(DATA.glob("*.csv")):
        if path.stem in ROW_TABLES:
            continue
        old, new = _rows(before / path.name), _rows(path)
        added, removed = list((new - old).elements()), list((old - new).elements())
        if not added and not removed:
            continue
        out += ["", f"### {path.stem}: {len(added)} added, {len(removed)} removed"]
        if path.stem == "transactions":
            lines = [(f"- {'removed: ' if sign else ''}{d['season']} wk {d['week']}: "
                      f"{_trade_side(d, 'party_a')} → {_trade_side(d, 'party_b')}")  # fmt: skip
                     for sign, rows in ((0, added), (1, removed)) for d in map(dict, rows)]  # fmt: skip
            out += _cap(lines)
        elif path.stem == "award_votes":
            tally: dict[tuple, Counter] = {}
            for sign, rows in ((1, added), (-1, removed)):
                for d in map(dict, rows):
                    tally.setdefault((d["season"], d["award"]), Counter())[d["nominee"]] += sign * float(
                        d["vote_value"]
                    )
            for (season, award), c in sorted(tally.items()):
                top = ", ".join(f"{n} {v:g}" for n, v in c.most_common(3))
                out.append(f"- {season} {award}: {top}")
    return out


def _recon_changes(before: Path) -> list[str]:
    """Lines added to / removed from the committed reconciliation reports (docs/reconciliation/)."""
    out = []
    for path in sorted(RECON.glob("*.md")):
        old_path = before / path.name
        old = old_path.read_text(encoding="utf-8").splitlines() if old_path.exists() else []
        new = path.read_text(encoding="utf-8").splitlines()
        diff = [ln for ln in difflib.unified_diff(old, new, lineterm="", n=0)
                if ln[:1] in "+-" and not ln.startswith(("+++", "---")) and ln[1:].strip()]  # fmt: skip
        if diff:
            out += [
                "",
                f"### Reconciliation: `{path.name}` ({len(diff)} lines changed)",
                "",
                "```diff",
                *diff[:MAX_LISTED],
            ]
            out += ([f"… and {len(diff) - MAX_LISTED} more"] if len(diff) > MAX_LISTED else []) + ["```"]
    return out


def summary(before: Path, season: int, validate_log: Path | None, recon_before: Path | None = None) -> str:
    log = json.loads(FETCH_LOG.read_text(encoding="utf-8")) if FETCH_LOG.exists() else {}
    if log.get("issue"):  # issue form (ingest/forms.py)
        out = [f"From {log['source']}, season **{season}**. Merging publishes it to the site and closes the issue.",
               "", f"Closes #{log['issue']}.", ""]  # fmt: skip
    elif log.get("source"):  # inbox upload (ingest/inbox.py)
        out = [f"From the {log['source']}, newest season **{season}**. Merging publishes it to the site.", ""]
    else:
        out = [f"ESPN pull for **{season}** (ingest workflow). Merging publishes it to the site.", ""]
        weeks = log.get("weeks") or []
        out.append(f"- Weeks fetched: {', '.join(map(str, weeks)) or 'none'}"
                   + (" (the latest final week again, for stat corrections)" if weeks else ""))  # fmt: skip
        out.append(f"- Draft fetched: {'yes' if log.get('draft') else 'no'}")
    if log.get("note"):
        out.append(f"- Note: {log['note']}")
    questions = REPORTS / "player_questions.json"  # written by ingest.drive when a player needs Kasey
    if questions.exists():
        from ingest import resolve  # (imports this module)

        out += resolve.section(json.loads(questions.read_text(encoding="utf-8")))

    old_games, new_games = _games(before), _games(DATA)
    added = [_game_line(new_games[k]) for k in new_games if k not in old_games]
    changed = []
    for k in new_games.keys() & old_games.keys():
        a, b = old_games[k], new_games[k]
        if (a["away_final"], a["home_final"]) != (b["away_final"], b["home_final"]):
            changed.append(f"{_game_line(b)} (was {a['away_final']}-{a['home_final']})")
    removed = [_game_line(old_games[k]) for k in old_games if k not in new_games]
    form = bool(log.get("issue"))  # an issue form: games and standings only if it changed them
    if added or not form:
        out += ["", f"### Games added ({len(added)})", *_cap([f"- {g}" for g in added])]
    if changed or removed:
        out += ["", f"### Existing results changed ({len(changed) + len(removed)})",
                *_cap([f"- {g}" for g in sorted(changed)] + [f"- removed: {g}" for g in removed])]  # fmt: skip

    old_starts, new_starts = _starts(before), _starts(DATA)
    fixes = []
    for k in sorted(new_starts.keys() & old_starts.keys()):
        a, b = old_starts[k], new_starts[k]
        if (a["player_id"], a["points"]) != (b["player_id"], b["points"]):
            g = new_games[k[0]]
            who = b["player_id"] if a["player_id"] == b["player_id"] else f"{a['player_id']} → {b['player_id']}"
            fixes.append(f"- {g['season']} week {g['week']} {_teams(g)[k[1] == 'home']} {k[2]}: {who}, "
                         f"{a['points']} → {b['points']}")  # fmt: skip
    if fixes:
        out += ["", f"### Starts changed ({len(fixes)}, e.g. ESPN stat corrections)", *_cap(fixes)]

    s_old, s_new = _standings(before, str(season)), _standings(DATA, str(season))
    if s_new and (not form or s_new != s_old):
        out += ["", f"### {season} standings", "", "| Seed | Team | Before | After |", "|---|---|---|---|"]
        for code, r in sorted(s_new.items(), key=lambda kv: kv[1].get("seed") or 99):
            o = s_old.get(code)
            moved = "" if not o or o.get("seed") == r.get("seed") else f" (was {o.get('seed')})"
            out.append(f"| {r.get('seed') or ''}{moved} | {r['name']} | {_record(o)} | {_record(r)} |")

    if validate_log and validate_log.exists():
        lines = validate_log.read_text(encoding="utf-8", errors="replace").splitlines()
        keep = [ln for ln in lines if ln.startswith(("WARNING", "ERROR", "  ", "validate: ")) and "tables" not in ln]
        out += ["", "### Validation", "", "```", *keep[-80:], "```"]

    out += _table_changes(before)
    out += _recon_changes(recon_before or before / "recon")

    needs = _read(REPORTS / "needs_alias.csv")
    if needs:
        out += ["", f"### Unresolved player names ({len(needs)}): validation fails until they're aliased",
                *_cap([f"- {r['name']} ({r['where']})" for r in needs])]  # fmt: skip
    return "\n".join(out) + "\n"


def hold_reasons(before: Path) -> list[str]:
    """Why a weekly PR should wait for Kasey instead of merging itself (empty = only new games and their starts).
    The workflow adds failed validation / import; everything here is a change to data that was already published."""
    reasons = []
    old_games, new_games = _games(before), _games(DATA)
    if any(k not in new_games for k in old_games) or any(
        (old_games[k]["away_final"], old_games[k]["home_final"]) != (g["away_final"], g["home_final"])
        for k, g in new_games.items()
        if k in old_games
    ):
        reasons.append("an existing game result changed")
    old_starts, new_starts = _starts(before), _starts(DATA)
    if any(k not in new_starts for k in old_starts) or any(
        (old_starts[k]["player_id"], old_starts[k]["points"]) != (s["player_id"], s["points"])
        for k, s in new_starts.items()
        if k in old_starts
    ):
        reasons.append("player points changed in a game already published (e.g. an ESPN stat correction)")
    for table in ("transactions", "award_votes"):
        if _rows(before / f"{table}.csv") != _rows(DATA / f"{table}.csv"):
            reasons.append(f"{table} changed (e.g. a new draft or trade)")
    if _read(REPORTS / "needs_alias.csv"):
        reasons.append("unresolved player names")
    return reasons


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("fetch")
    p.add_argument("--season", type=int, default=None)
    p = sub.add_parser("summary")
    p.add_argument("--before", type=Path, required=True, help="copy of data/*.csv taken before the run")
    p.add_argument("--season", type=int, default=None)
    p.add_argument("--validate-log", type=Path, default=None)
    p.add_argument("--out", type=Path, default=None)
    p.add_argument("--hold-out", type=Path, default=None, help="write hold_reasons(), one per line (empty = clean)")
    args = ap.parse_args(argv)
    if args.cmd == "fetch":
        season = args.season or season_for(dt.date.today())
        try:
            log = fetch(season)
        except (espn.EspnAuthError, espn.EspnSchemaError) as e:
            print(f"espn: {e}", file=sys.stderr)
            return 1
        FETCH_LOG.parent.mkdir(parents=True, exist_ok=True)
        FETCH_LOG.write_text(json.dumps(log), encoding="utf-8")
        print(f"weekly: {season}: weeks {log['weeks'] or 'none'}; draft {log['draft']}; {log['note']}".rstrip("; "))
        return 0
    season = args.season or json.loads(FETCH_LOG.read_text(encoding="utf-8"))["season"]
    text = summary(args.before, season, args.validate_log)
    if args.hold_out:
        args.hold_out.write_text("".join(f"{r}\n" for r in hold_reasons(args.before)), encoding="utf-8")
    if args.out:
        args.out.write_text(text, encoding="utf-8")
    else:
        print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
