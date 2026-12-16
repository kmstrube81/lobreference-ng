"""Answer an ingest PR's player questions by ticking a box on the PR (Kasey, 2026-12-16).

When `ingest.drive` stops because an ESPN player might be an existing site player (ingest/players.py), it saves the
questions to reports/player_questions.json and the PR description (`ingest.weekly summary`) lists them as task-list
checkboxes, each with a hidden marker:

  - [ ] Same player as **anthony-richardson** (Anthony Richardson) <!-- resolve {"espn_id": 4429084, ...} -->

Ticking a box edits the PR description, which runs the **resolve** workflow (.github/workflows/resolve.yml) on the PR's
branch:

  python -m ingest.resolve apply --event FILE --errors FILE

reads the ticked boxes from the event file, appends them to data/espn_links.yaml, and restores the run's fetch log
from the hidden `ingest-state` marker (written by `python -m ingest.resolve state`); the workflow then reruns the
shared rebuild (.github/scripts/rebuild-and-pr.sh), which commits to the same branch and rewrites the description.
Any questions left (or new ones) come back as new checkboxes.

The PR description is untrusted input (anyone with write access can edit it): it's only read here, from the event file,
and a player_id must already be in data/players.csv. The workflow only runs this for edits by the owner or a
collaborator with write access.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
from pathlib import Path

import yaml

from ingest import players, weekly
from ingest.common import DATA, read_table

CHOICE_RE = re.compile(r"^\s*[-*] \[([ xX])\] .*<!-- resolve (\{.*?\}) -->\s*$")
KINDS = ("weekly", "espn", "inbox", "form")  # rebuild-and-pr.sh KIND
STATE_RE = re.compile(r"<!-- ingest-state (\{.*?\}) -->")


class ResolveError(RuntimeError):
    pass


def _marker(obj: dict) -> str:
    return json.dumps(obj, ensure_ascii=False).replace("--", "-\\u002d")  # never closes the HTML comment early


def section(questions: list[dict]) -> list[str]:
    """The PR description's checkboxes, one group per question (`ingest.weekly summary`)."""
    if not questions:
        return []
    out = ["", f"### ❓ Player questions ({len(questions)}): tick one box for each",
           "", "The import stopped: ESPN has a player it can't match for sure. Tick the right answer; within a few "
           "minutes this PR rebuilds itself and the description is rewritten (only the repo owner and collaborators "
           "can). The answer is saved in `data/espn_links.yaml`."]  # fmt: skip
    for q in questions:
        out += ["", f"**ESPN {q['espn_id']}: {q['name']} ({q['position']})**"]
        base = {"espn_id": q["espn_id"], "name": q["name"]}
        for c in q["candidates"]:
            mark = _marker({**base, "player_id": c["player_id"]})
            out.append(f"- [ ] Same player as **{c['player_id']}** ({c['full_name']}); the site shows ESPN's "
                       f"spelling from now on <!-- resolve {mark} -->")  # fmt: skip
        mark = _marker({**base, "player_id": players.DISTINCT})
        out.append(f"- [ ] A different player: add {q['name']} as a new player <!-- resolve {mark} -->")
    return out


def state(kind: str, log_path: Path = weekly.FETCH_LOG) -> str:
    """The hidden line the rebuild script appends to the PR description: what the run was, for a rerun."""
    log = json.loads(log_path.read_text(encoding="utf-8")) if log_path.exists() else {}
    return f"<!-- ingest-state {_marker({'kind': kind, 'log': log})} -->"


def choices(body: str) -> tuple[list[dict], dict | None]:
    """(ticked answers, the ingest-state) in a PR description."""
    ticked = []
    for line in body.splitlines():
        m = CHOICE_RE.match(line)
        if m and m.group(1) in "xX":
            try:
                ticked.append(json.loads(m.group(2)))
            except json.JSONDecodeError as e:
                raise ResolveError(f"a ticked box's marker isn't readable ({e}); don't edit the hidden text") from e
    m = STATE_RE.search(body)
    return ticked, json.loads(m.group(1)) if m else None


def apply(event: dict, links: Path = players.LINKS, players_csv: Path = DATA / "players.csv") -> list[dict]:
    """Append the ticked answers to espn_links.yaml (all or none). Returns the new entries (empty: nothing ticked or
    every tick already saved)."""
    pr = event.get("pull_request") or {}
    ticked, _ = choices(pr.get("body") or "")
    known = {r["player_id"] for r in read_table(players_csv)}
    linked, distinct = players.load_links(links)
    saved = {**linked, **dict.fromkeys(distinct, players.DISTINCT)}
    problems, new, seen = [], [], {}
    for t in ticked:
        eid, pid, name = t.get("espn_id"), t.get("player_id"), t.get("name")
        if not isinstance(eid, int) or not isinstance(pid, str) or not isinstance(name, str):
            problems.append(f"a ticked box's marker is incomplete: {t}")
            continue
        if eid in seen and seen[eid] != pid:
            problems.append(f"ESPN {eid} {name}: two boxes are ticked ({seen[eid]} and {pid}); untick one")
            continue
        seen[eid] = pid
        if pid != players.DISTINCT and pid not in known:
            problems.append(f"ESPN {eid} {name}: {pid} isn't a player in data/players.csv")
        elif eid in saved:
            if saved[eid] != pid:
                problems.append(f"ESPN {eid} {name} is already saved as {saved[eid]} in data/espn_links.yaml")
        elif all(e["espn_id"] != eid for e in new):
            who, n = (event.get("sender") or {}).get("login", "?"), event.get("number", "?")
            what = "a different player from the look-alike" if pid == players.DISTINCT else f"same player as {pid}"
            new.append({"espn_id": eid, "player_id": pid, "espn_name": name, "reason": f"{what} (ticked on PR #{n})",
                        "source": f"{who} on PR #{n}, {dt.date.today().isoformat()}"})  # fmt: skip
    if problems:
        raise ResolveError("\n".join(problems))
    if new:
        text = links.read_text(encoding="utf-8") if links.exists() else ""
        if text and not text.endswith("\n"):
            text += "\n"
        links.write_text(text + yaml.safe_dump(new, sort_keys=False, allow_unicode=True), encoding="utf-8",
                         newline="\n")  # fmt: skip
        players.load_links(links)  # still well formed
    return new


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("state", help="print the hidden ingest-state line for the PR description")
    p.add_argument("--kind", required=True)
    p = sub.add_parser("apply", help="save the ticked answers from a pull_request event")
    p.add_argument("--event", type=Path, required=True)
    p.add_argument("--errors", type=Path, required=True)
    args = ap.parse_args(argv)
    if args.cmd == "state":
        print(state(args.kind))
        return 0
    event = json.loads(args.event.read_text(encoding="utf-8"))
    out = {"applied": "false", "kind": ""}
    try:
        new = apply(event)
        _, st = choices((event.get("pull_request") or {}).get("body") or "")
        if new and (not st or st.get("kind") not in KINDS or not isinstance(st.get("log"), dict)):
            raise ResolveError("the PR description's hidden ingest-state line is missing or unreadable")
    except (ResolveError, players.PlayerIdentityError) as e:
        args.errors.write_text(str(e) + "\n", encoding="utf-8")
        new = []
    if new:
        weekly.FETCH_LOG.parent.mkdir(parents=True, exist_ok=True)
        weekly.FETCH_LOG.write_text(json.dumps(st["log"]), encoding="utf-8")
        out = {"applied": "true", "kind": st["kind"]}
        for e in new:
            print(f"resolve: ESPN {e['espn_id']} {e['espn_name']} -> {e['player_id']}")
    else:
        print("resolve: nothing new ticked")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as fh:
            fh.writelines(f"{k}={v}\n" for k, v in out.items())
    return 0


if __name__ == "__main__":
    sys.exit(main())
