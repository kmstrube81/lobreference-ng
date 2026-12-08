"""Phase 5c: league data entered through GitHub Issue forms, for whatever the weekly workbook doesn't have.

The forms (.github/ISSUE_TEMPLATE/) replace the legacy Google Forms (data/raw/legacy/apps-script/: awardfunctions.gs,
hofvoting.gs, bakermayfieldaward.gs, jaycutleraward.gs, submitawardblurb.gs, transactionfunctions.gs):

  Award ballot    one owner's MVP 1st/2nd/3rd (5/3/1), Owner of the Year 1st/2nd/3rd (5/3/1; a team, stored as its
                  owner's display name like the workbook rows) and Hall of Fame yes votes (1 each)
  Award winner    Draft Dud (BAKER), Rookie of the Year (ROOKIE), Jay Cutler Award (CUTLER): one vote of 1 with the
                  blurb; or a Hall of Fame inductee's blurb (HOF, vote 0, as Drive recorded it)
  Trade           week, two teams, what each sends (players, cash, rookie picks)
  Keepers         a team's keepers with their cost, and its rookie draft picks
  Cash            a payment between a team and the Bank (anything other than the Jan 1 deposit, which follows the rule)

.github/workflows/issue-to-csv.yml runs

  python -m ingest.forms take --event "$GITHUB_EVENT_PATH" --errors FILE

when an issue is opened or edited: it reads the issue, checks it (seasons, teams, every player name against
players.csv, no second ballot from the same owner), and saves the answers as typed to
data/raw/forms/<season>/issue-<n>.json (the issue's own file: an edit rewrites it), plus reports/weekly/fetch.json for
the PR. Problems go to FILE for the workflow to post on the issue; nothing is saved then. An issue that isn't one of
the forms is left alone.

`python -m ingest.drive` then reads every saved form: award votes here (`build`, after the workbook panels), the
rest in the budget ledger (ingest/budgets.py). The workbook wins where it has the same data, so a form never doubles
it: award forms count only for seasons with no award panels in the workbook; keepers / rookie picks only when the
workbook has no keeper list / rookie results for the season (and win over ESPN's keeper flag and auction price, Kasey
2026-12-06); a trade the workbook also lists (same week, teams and items; week 0 too, so a transfer portal result
entered as a Trade matches the workbook's RFA row) is counted once. The portal has no form: a Trade plus a keeper.
docs/reconciliation/forms.md lists every form and what became of it.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

from ingest.common import DATA, RAW, ROOT, read_table
from ingest.workbook_awards import AwardPanelError, Names

FORMS = RAW / "forms"
RECON = ROOT / "docs" / "reconciliation" / "forms.md"
FIRST_AWARDS = 2024  # Drive + workbook panels before; forms count only where the panels are missing
FIRST_LEDGER = 2025  # the Drive ledger has 2011-2024 (ingest/budgets.py FIRST)
CODES = ("499", "Arms", "BB", "BR", "CC", "LM", "NH", "RM")
NO_RESPONSE = "_No response_"

SEASON = "Season"
WEEK = "Week"
TEAM = "Team"
LABELS = {
    "ballot": [SEASON, "Voter", "MVP 1st place", "MVP 2nd place", "MVP 3rd place", "Owner of the Year 1st place",
               "Owner of the Year 2nd place", "Owner of the Year 3rd place", "Hall of Fame yes votes"],
    "winner": [SEASON, "Award", "Winner", "Blurb"],
    "trade": [SEASON, WEEK, "Team A", "Team A sends: players", "Team A sends: cash", "Team A sends: rookie picks",
              "Team B", "Team B sends: players", "Team B sends: cash", "Team B sends: rookie picks", "Notes"],
    "keepers": [SEASON, TEAM, "Keepers", "Rookie draft picks"],
    "cash": [SEASON, WEEK, TEAM, "Direction", "Amount", "Reason"],
}  # fmt: skip
TITLES = {"ballot": "Award ballot", "winner": "Award winner", "trade": "Trade", "keepers": "Keepers", "cash": "Cash"}
REQUIRED = {
    "ballot": [SEASON, "Voter", "MVP 1st place"],
    "winner": [SEASON, "Award", "Winner"],
    "trade": [SEASON, WEEK, "Team A", "Team B"],
    "keepers": [SEASON, TEAM],
    "cash": [SEASON, WEEK, TEAM, "Direction", "Amount"],
}
AWARDS = {  # Award winner dropdown -> award_votes.award, vote_value
    "Draft Dud of the Year (Baker Mayfield Trophy)": ("BAKER", 1),
    "Kareem Hunt Rookie of the Year": ("ROOKIE", 1),
    "Jay Cutler Award": ("CUTLER", 1),
    "Hall of Fame inductee blurb": ("HOF", 0),
}
RECEIVES, PAYS = "The team receives cash from the Bank", "The team pays cash to the Bank"
PICK_RE = re.compile(r"^(\d{4})(?:\s+(\S+))?(?:\s+rookie(?:\s+draft)?\s+pick)?$", re.I)
KEEPER_RE = re.compile(r"^(.+?)[\s,-]*\(?\$\s*(\d+)\)?$")
VIA_RE = re.compile(r"^(.+?)\s*\(via\s+(\S+)\)$", re.I)


class FormError(ValueError):
    pass


# ---------------------------------------------------------------- reading an issue
def parse_body(body: str) -> dict[str, str]:
    """An issue form's body ("### Label\\n\\nvalue" per field) -> {label: value}; unanswered fields are ""."""
    out: dict[str, str] = {}
    label = None
    for line in (body or "").replace("\r\n", "\n").split("\n"):
        if line.startswith("### "):
            label = line[4:].strip()
            out[label] = ""
        elif label is not None:
            out[label] += line + "\n"
    return {k: "" if v.strip() == NO_RESPONSE else v.strip() for k, v in out.items()}


def detect(fields: dict[str, str]) -> str | None:
    return next((k for k, labels in LABELS.items() if set(labels) == set(fields)), None)


def _lines(text: str) -> list[str]:
    return [x.strip(" -*\t") for x in (text or "").splitlines() if x.strip(" -*\t")]


def _team(value: str, label: str) -> str:
    """Dropdown values are "BB (USA Brother Beaters)"; a bare code is fine too."""
    code = (value or "").split(" (")[0].strip()
    if code not in CODES:
        raise FormError(f"{label}: {value!r} isn't one of the teams ({', '.join(CODES)})")
    return code


def _int(value: str, label: str, lo: int, hi: int) -> int:
    v = (value or "").strip().lstrip("$").replace(",", "")
    if not re.fullmatch(r"-?\d+", v) or not lo <= int(v) <= hi:
        raise FormError(f"{label}: {value!r} should be a whole number from {lo} to {hi}")
    return int(v)


# ---------------------------------------------------------------- one form -> rows
class Form:
    """A saved form: {"form": kind, "issue": n, "season": s, "fields": {label: value as typed}}."""

    def __init__(self, record: dict, names: Names) -> None:
        self.kind, self.issue, self.fields, self.names = record["form"], record["issue"], record["fields"], names
        self.season = record["season"]
        self.where = f"issue #{self.issue}"
        self.errors: list[str] = []

    def f(self, label: str) -> str:
        return self.fields.get(label, "")

    def player(self, name: str, label: str) -> str | None:
        """Exact names only (CLAUDE.md: never guessed); a near miss is suggested back on the issue."""
        try:
            return self.names.player(name, label, fuzzy=False)
        except AwardPanelError as e:
            self.errors.append(str(e))
            return None

    def check(self) -> None:
        if self.errors:
            raise FormError("\n".join(self.errors))

    # -------------------------------------------------- awards
    def votes(self) -> list[dict]:
        """award_votes rows (no vote_id), in the order Drive kept: MVP 5/3/1, OOTY 5/3/1, Hall of Fame yeses."""
        out: list[dict] = []
        s = self.season
        if self.kind == "ballot":
            _team(self.f("Voter"), "Voter")
            seen = set()
            for place, pts in (("1st", 5), ("2nd", 3), ("3rd", 1)):
                name = self.f(f"MVP {place} place")
                if not name:
                    continue
                pid = self.player(name, f"MVP {place} place")
                if pid in seen:
                    self.errors.append(f"MVP {place} place: {name} is already on this ballot")
                seen.add(pid)
                out.append({"award": "MVP", "season": s, "nominee": name, "player_id": pid, "owner_id": None,
                            "vote_value": pts, "blurb": None})  # fmt: skip
            seen = set()
            for place, pts in (("1st", 5), ("2nd", 3), ("3rd", 1)):
                value = self.f(f"Owner of the Year {place} place")
                if not value:
                    continue
                try:
                    oid = self.names.owner(_team(value, f"Owner of the Year {place} place"), s, self.where)
                except (FormError, AwardPanelError) as e:
                    self.errors.append(str(e))
                    continue
                if oid in seen:
                    self.errors.append(f"Owner of the Year {place} place: {value} is already on this ballot")
                seen.add(oid)
                out.append({"award": "OOTY", "season": s, "nominee": self.names.owner_name[oid], "player_id": None,
                            "owner_id": oid, "vote_value": pts, "blurb": None})  # fmt: skip
            for name in _lines(self.f("Hall of Fame yes votes")):
                pid = self.player(name, "Hall of Fame yes votes")
                out.append({"award": "HOF", "season": s, "nominee": name, "player_id": pid, "owner_id": None,
                            "vote_value": 1, "blurb": None})  # fmt: skip
        elif self.kind == "winner":
            if self.f("Award") not in AWARDS:
                raise FormError(f"Award: {self.f('Award')!r} isn't one of {list(AWARDS)}")
            award, value = AWARDS[self.f("Award")]
            name = self.f("Winner")
            if award == "CUTLER":  # nominees can be anything ("ESPN"); linked to a player only on an exact match
                try:
                    pid = self.names.player(name, "Winner", fuzzy=False)
                except AwardPanelError:
                    pid = None
            else:
                pid = self.player(name, "Winner")
            out.append({"award": award, "season": s, "nominee": name, "player_id": pid, "owner_id": None,
                        "vote_value": value, "blurb": self.f("Blurb") or None})  # fmt: skip
        self.check()
        return out

    def vote_key(self) -> tuple:
        """What one season can have only one of: a voter's ballot, a winner per award (an inductee blurb per player)."""
        if self.kind == "ballot":
            return ("ballot", self.season, _team(self.f("Voter"), "Voter"))
        award = AWARDS.get(self.f("Award"), ("?",))[0]
        return ("winner", self.season, award, self.f("Winner").casefold() if award == "HOF" else "")

    # -------------------------------------------------- ledger
    def _side(self, side: str, team: str) -> dict:
        label = f"Team {side} sends"
        players = [self.player(n, f"{label}: players") for n in _lines(self.f(f"{label}: players"))]
        cash_text = self.f(f"{label}: cash")
        cash = _int(cash_text, f"{label}: cash", 0, 2000) if cash_text else None
        picks = []
        for line in _lines(self.f(f"{label}: rookie picks")):
            m = PICK_RE.match(line)
            if not m:
                self.errors.append(f"{label}: rookie picks: {line!r} should look like `2027` (the team's own pick) or "
                                   "`2027 RM` (the pick RM started with)")  # fmt: skip
                continue
            picks.append(f"{m.group(1)} {_team(m.group(2), f'{label}: rookie picks') if m.group(2) else team}")
        return {"players": [p for p in players if p], "cash": cash or None, "picks": picks}

    def trade(self) -> dict:
        week = _int(self.f(WEEK), WEEK, 0, 18)
        a, b = _team(self.f("Team A"), "Team A"), _team(self.f("Team B"), "Team B")
        if a == b:
            raise FormError("Team A and Team B are the same team")
        x, y = self._side("A", a), self._side("B", b)
        self.check()
        if not any(x.values()) and not any(y.values()):
            raise FormError("neither team sends anything")
        return {"week": week, "a": a, "b": b, "x": x, "y": y}

    def keepers(self) -> dict:
        team = _team(self.f(TEAM), TEAM)
        kept: list[tuple[str, int]] = []
        for line in _lines(self.f("Keepers")):
            m = KEEPER_RE.match(line)
            if not m:
                self.errors.append(f"Keepers: {line!r} should look like `Puka Nacua $118`")
                continue
            pid = self.player(m.group(1), "Keepers")
            if pid:
                kept.append((pid, int(m.group(2))))
        rookies: list[tuple[str, str]] = []
        for line in _lines(self.f("Rookie draft picks")):
            m = VIA_RE.match(line)
            name, via = (m.group(1), m.group(2)) if m else (line, team)
            pid = self.player(name, "Rookie draft picks")
            try:
                via = _team(via, "Rookie draft picks (via)")
            except FormError as e:
                self.errors.append(str(e))
            if pid:
                rookies.append((pid, via))
        self.check()
        if not kept and not rookies:
            raise FormError("no keepers or rookie picks listed")
        return {"team": team, "keepers": kept, "rookies": rookies}

    def cash(self) -> dict:
        week = _int(self.f(WEEK), WEEK, -1, 18)
        team = _team(self.f(TEAM), TEAM)
        amount = _int(self.f("Amount"), "Amount", 1, 2000)
        if self.f("Direction") not in (RECEIVES, PAYS):
            raise FormError(f"Direction: {self.f('Direction')!r} isn't one of the choices")
        return {"week": week, "team": team, "amount": amount, "receives": self.f("Direction") == RECEIVES,
                "reason": self.f("Reason")}  # fmt: skip

    def rows(self):
        return {"ballot": self.votes, "winner": self.votes, "trade": self.trade, "keepers": self.keepers,
                "cash": self.cash}[self.kind]()  # fmt: skip

    def describe(self) -> str:
        f = self.f
        if self.kind == "ballot":
            return f"{self.season} award ballot from {f('Voter').split(' (')[0]}"
        if self.kind == "winner":
            return f"{self.season} {f('Award')}: {f('Winner')}"
        if self.kind == "trade":
            return f"{self.season} week {f(WEEK)} trade: {f('Team A').split(' (')[0]} / {f('Team B').split(' (')[0]}"
        if self.kind == "keepers":
            return f"{self.season} keepers and rookie picks: {f(TEAM).split(' (')[0]}"
        return f"{self.season} week {f(WEEK)} cash: {f(TEAM).split(' (')[0]} ${f('Amount').lstrip('$ ')}"


# ---------------------------------------------------------------- all saved forms
def load_names(data: Path = DATA) -> Names:
    tenure = [
        {**t, **{k: int(t[k]) if t[k] else None for k in ("start_season", "start_week", "end_season", "end_week")}}
        for t in read_table(data / "owner_tenure.csv")
    ]
    return Names(read_table(data / "players.csv"), read_table(data / "owners.csv"), tenure)


def saved(forms_dir: Path = FORMS) -> list[dict]:
    return sorted(
        (json.loads(p.read_text(encoding="utf-8")) for p in forms_dir.glob("*/issue-*.json")),
        key=lambda r: r["issue"],
    )


class Submissions:
    """Every saved form, with what the import did with it (for docs/reconciliation/forms.md)."""

    def __init__(self, names: Names, forms_dir: Path = FORMS) -> None:
        self.forms = [Form(r, names) for r in saved(forms_dir)]
        self.status: dict[int, str] = {}

    def of(self, kind: str | tuple, season: int | None = None) -> list[Form]:
        kinds = (kind,) if isinstance(kind, str) else kind
        return [f for f in self.forms if f.kind in kinds and (season is None or f.season == season)]

    def mark(self, form: Form, status: str) -> None:
        self.status[form.issue] = status

    def report(self) -> str:
        lines = [
            "# Issue forms",
            "",
            "Generated by `python -m ingest.drive` (ingest/forms.py); don't edit. Every form saved in",
            "`data/raw/forms/` and what the import did with it. The workbook wins where it has the same data.",
            "",
        ]
        if not self.forms:
            return "\n".join(lines + ["No forms yet."]) + "\n"
        lines += ["| Issue | Form | What it was used for |", "|---|---|---|"]
        for f in self.forms:
            status = self.status.get(f.issue, "not used (no season to put it in yet)")
            lines.append(f"| #{f.issue} | {f.describe()} | {status} |")
        return "\n".join(lines) + "\n"

    def write_recon(self) -> None:
        RECON.parent.mkdir(parents=True, exist_ok=True)
        RECON.write_text(self.report(), encoding="utf-8", newline="\n")


def build_awards(tables: dict[str, list[dict]], subs: Submissions, panel_seasons: set[int]) -> None:
    """Append the award forms' votes (after the workbook's), skipping seasons the workbook has panels for."""
    next_id = max(v["vote_id"] for v in tables["award_votes"]) + 1
    for form in subs.of(("ballot", "winner")):
        if form.season in panel_seasons:
            subs.mark(form, f"not used: the workbook has {form.season} award panels")
            continue
        votes = form.votes()
        for v in votes:
            tables["award_votes"].append({"vote_id": next_id, **v})
            next_id += 1
        subs.mark(form, f"{len(votes)} award votes")


# ---------------------------------------------------------------- take (the workflow)
def take(event: dict, data: Path = DATA, forms_dir: Path = FORMS) -> dict | None:
    """Check the issue in a GitHub `issues` event and save it. None when it isn't one of the forms."""
    issue = event["issue"]
    fields = parse_body(issue.get("body") or "")
    kind = detect(fields)
    if kind is None:
        return None
    missing = [k for k in REQUIRED[kind] if not fields.get(k)]
    if missing:
        raise FormError(f"required: {', '.join(missing)}")
    season = _int(fields[SEASON], SEASON, 2011, 2100)
    first = FIRST_AWARDS if kind in ("ballot", "winner") else FIRST_LEDGER
    if season < first:
        raise FormError(f"Season: {season} is already in the Drive records; forms are for {first} on")
    record = {"form": kind, "issue": issue["number"], "season": season, "fields": fields}
    form = Form(record, load_names(data))
    form.rows()  # raises FormError with every problem found
    if kind in ("ballot", "winner"):
        from ingest.workbook_awards import Panels, panel_seasons

        if season in panel_seasons(Panels([], [], [])):
            raise FormError(f"the workbook already has the {season} award panels, so its votes come from there")
        key = form.vote_key()
        for other in saved(forms_dir):
            if other["issue"] != issue["number"] and other["form"] == kind:
                if Form(other, form.names).vote_key() == key:
                    raise FormError(f"issue #{other['issue']} already has this ({form.describe()}); edit that one")
    path = forms_dir / str(season) / f"issue-{issue['number']}.json"
    for old in forms_dir.glob(f"*/issue-{issue['number']}.json"):  # an edit that changed the season
        if old != path:
            old.unlink()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(record, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    return {
        "season": season,
        "weeks": [],
        "draft": False,
        "note": "",
        "source": f"issue #{issue['number']} ({TITLES[kind]} form)",
        "issue": issue["number"],
        "title": f"{TITLES[kind]} form #{issue['number']}: {form.describe()}",
    }


def main(argv: list[str] | None = None) -> int:
    from ingest.weekly import FETCH_LOG

    ap = argparse.ArgumentParser(prog="python -m ingest.forms")
    sub = ap.add_subparsers(dest="cmd", required=True)
    t = sub.add_parser("take", help="check and save the issue form in a GitHub issues event")
    t.add_argument("--event", type=Path, required=True)
    t.add_argument("--errors", type=Path, required=True, help="where to write problems for the issue comment")
    args = ap.parse_args(argv)
    event = json.loads(args.event.read_text(encoding="utf-8"))
    try:
        log = take(event)
    except FormError as e:
        args.errors.write_text(str(e) + "\n", encoding="utf-8")
        print(f"forms: issue #{event['issue']['number']}: {e}", file=sys.stderr)
        log = None
    if (out := os.environ.get("GITHUB_OUTPUT")) is not None:
        with open(out, "a", encoding="utf-8") as fh:
            fh.write(f"taken={'true' if log else 'false'}\n")
    if log is None:
        if not args.errors.exists():
            print("forms: not one of the issue forms; nothing to do")
        return 0
    FETCH_LOG.parent.mkdir(parents=True, exist_ok=True)
    FETCH_LOG.write_text(json.dumps(log), encoding="utf-8")
    print(f"forms: saved {log['title']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
