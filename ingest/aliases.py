"""Phase 2b: map every workbook player label ("J. Hurts", "Ca. Johnson", "Seahawks") to a player_id.

Usage:  python -m ingest.aliases

One alias row per (label, season, franchise), so a label like "A. Brown" can mean different players in different
team-seasons (docs/schema.md player_aliases). Never guessed (CLAUDE.md):

  2011–2024 (Drive overlap)  resolved only when exactly one player is name-compatible with the label AND that
                             player started for the same franchise in a week the label scored, with the same points
                             ("name+points"). If no name-compatible player fits but exactly one player matches the
                             points every week, that is a *suggestion* for Kasey, not an alias.
  2025 (no Drive)            the same rules, against ESPN starts (data/raw/espn/<season>/week-NN.json, mapped to
                             player_id through players.espn_id). Players new in 2025 come from ESPN (ingest/players.py).
  either era                 a name-compatible player who started for the franchise in every one of the label's
                             weeks, but never with the same points, is "name+week": the player is certain and the
                             points are a scoring error for the reconciliation / corrections, not an identity question.

Outputs: data/player_aliases.csv (keeps non-workbook rows), docs/reconciliation/workbook-aliases.md (summary +
review list, committed), reports/phase2/needs_alias_workbook.csv (review list as CSV, gitignored).
"""

from __future__ import annotations

import csv
import json
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass, field

import openpyxl

from ingest import espn
from ingest.common import DATA, RAW, REPORTS, ROOT, norm, read_table, slug, write_table
from ingest.drive import ESPN_TEAM_ID, IDX, LINEAGE
from ingest.workbook import WORKBOOK, read_blocks

DOC = ROOT / "docs" / "reconciliation" / "workbook-aliases.md"
REVIEW_CSV = REPORTS / "phase2" / "needs_alias_workbook.csv"
SECTION_POSITION = {"QUARTERBACK": "QB", "RUNNING BACK": "RB", "WIDE RECEIVER": "WR", "TIGHT END": "TE",
                    "DEF/SP": "DST", "KICKER": "K"}  # fmt: skip
SUFFIX_RE = re.compile(r",?\s+(Jr\.?|Sr\.?|II|III|IV|V)$")  # "Odell Beckham Jr.", label "O. Beckham, Jr."
LABEL_RE = re.compile(r"^((?:[A-Za-z]{1,4}[.,])+)\s*(.+)$")  # "Ju. Jones", "A.J. Green", "D.Hopkins", "D, Walker"
FIRST_SEASON_WITHOUT_DRIVE = 2025  # from here, labels are checked against ESPN starts instead of Drive
REGULAR_WEEKS = 14  # the workbook's week columns; ESPN playoff weeks aren't in the team blocks
# The same NFL franchise under earlier names (a fact about the team, not a guess; points still have to match).
DST_FORMER_NAMES = {"Redskins": "Commanders", "Washington": "Commanders", "Football Team": "Commanders"}
LAST_SEASON = 2026  # 2026: ESPN is the source (decisions §2); its workbook labels are mapped only to cross-check ESPN


@dataclass
class Occurrence:
    season: int
    franchise: str
    section: str
    label: str
    weeks: dict[int, int | float] = field(default_factory=dict)  # week -> points
    player_id: str | None = None
    method: str = ""
    problem: str = ""
    suggestion: str = ""


def split_label(label: str) -> tuple[str, str] | None:
    """First-name part (letters only, lower case) and surname.

    "J. Hurts" -> ('j', 'Hurts'); "A.J. Green" -> ('aj', 'Green'); "D.Hopkins" -> ('d', 'Hopkins');
    "Ty' Williams" -> ('ty', 'Williams'); "Darrell Henderson" -> ('darrell', 'Henderson'). None if one word.
    """
    m = LABEL_RE.match(label.strip())
    if m and " " not in m.group(1):
        first, rest = m.group(1), m.group(2)
    else:
        parts = label.strip().split(None, 1)
        if len(parts) != 2:
            return None
        first, rest = parts
    return re.sub(r"[^a-z]", "", first.lower()), rest


def name_compatible(label: str, section: str, full_name: str) -> bool:
    if section == "DEF/SP":
        nickname = DST_FORMER_NAMES.get(label.strip(), label.strip())
        return norm(nickname) + "dst" == norm(full_name)
    base = SUFFIX_RE.sub("", full_name.strip())
    if norm(SUFFIX_RE.sub("", label.strip())) == norm(base):
        return True
    parts = split_label(SUFFIX_RE.sub("", label.strip()))
    if not parts:
        return False
    initials, surname = parts
    first, last = _first_last(full_name)
    # Surname must match the end of the name ("J. Romo" ~ "John Parker Romo").
    tokens = last.split()
    tails = {norm(" ".join(tokens[i:])) for i in range(len(tokens))}
    return bool(initials) and norm(surname) in tails and norm(first).startswith(initials)


def _first_last(full_name: str) -> tuple[str, str]:
    first, _, last = SUFFIX_RE.sub("", full_name.strip()).partition(" ")
    return first, last


def edit_distance(a: str, b: str) -> int:
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def close_spelling(label: str, section: str, full_name: str) -> bool:
    """Same first initial and a surname (or D/ST nickname) at most 2 edits away: "A. Jeffrey" ~ "Alshon Jeffery"."""
    if section == "DEF/SP":
        return edit_distance(norm(label), norm(full_name.removesuffix(" DST"))) <= 2
    parts = split_label(SUFFIX_RE.sub("", label.strip()))
    if not parts:
        return False
    initials, surname = parts
    first, last = _first_last(full_name)
    return norm(first)[:1] == initials[:1] and edit_distance(norm(last), norm(surname)) <= 2


class Resolver:
    def __init__(self) -> None:
        self.players = read_table(DATA / "players.csv")
        self.position = {p["player_id"]: p["position"] for p in self.players}
        self.full = {p["player_id"]: p["full_name"] for p in self.players}
        # Every name a player has gone by: players.csv shows ESPN's spelling for ESPN_LINKS players ("Hollywood
        # Brown"), but older workbook labels use the Player_Index name ("M. Brown" for Marquise Brown).
        self.names = {pid: {full} for pid, full in self.full.items()}
        for p in read_table(IDX / "DATA_Player_Index - Index.csv"):
            pid = slug(p["Name"])
            if pid in self.names:
                self.names[pid].add(p["Name"])
        games = {int(g["game_id"]): g for g in read_table(DATA / "games.csv")}
        # (season, franchise, week) -> {player_id: points}: Drive starts for 2011–2024, ESPN starts from 2025.
        self.starts: dict[tuple[int, str, int], dict[str, int]] = defaultdict(dict)
        for s in read_table(DATA / "starts.csv"):
            g = games[int(s["game_id"])]
            if int(g["season"]) >= FIRST_SEASON_WITHOUT_DRIVE:  # those starts come from these aliases
                continue
            fr = g[f"{s['side']}_franchise"]
            self.starts[(int(g["season"]), fr, int(g["week"]))][s["player_id"]] = int(s["points"])
        by_espn = {int(p["espn_id"]): p["player_id"] for p in self.players if p["espn_id"]}
        for path in sorted((RAW / "espn").glob("*/week-*.json")):
            season, week = int(path.parent.name), int(path.stem.split("-")[1])
            if season < FIRST_SEASON_WITHOUT_DRIVE or week > REGULAR_WEEKS:
                continue
            for r in espn.parse_lineups(json.loads(path.read_text(encoding="utf-8")), week):
                if r["espn_player_id"] is not None:
                    pts = int(r["points"]) if float(r["points"]).is_integer() else r["points"]
                    self.starts[(season, r["franchise_id"], week)][by_espn[r["espn_player_id"]]] = pts

    def team_name(self, code: str, season: int) -> str:
        current = {"BB": "USA Brother Beaters", "499": "Aaron's 499", "NH": "Ninja Hippos", "RM": "Raging Marshalls",
                   "CC": "Christian Coalition", "Arms": "Dirt Burrow Armadillos", "LM": "Lodge Moose",
                   "BR": "MacTowne Barn Raisers"}  # fmt: skip
        for f, first, last, name in LINEAGE:
            if f == code and first <= season <= last:
                return name
        return current[code]

    def occurrences(self) -> list[Occurrence]:
        wb = openpyxl.load_workbook(WORKBOOK, read_only=True, data_only=True)
        out: list[Occurrence] = []
        for season in range(2011, LAST_SEASON + 1):
            names = {norm(self.team_name(c, season)): c for c in ESPN_TEAM_ID}
            for b in read_blocks(season, wb=wb):
                code = names.get(norm(b.header))
                if code is None:
                    raise SystemExit(f"{season}: workbook block {b.header!r} matches no franchise name")
                occ: dict[tuple[str, str], Occurrence] = {}
                for (section, label, week), pts in b.points.items():
                    o = occ.setdefault((section, label), Occurrence(season, code, section, label))
                    o.weeks[week] = pts
                out.extend(occ.values())
        return out

    def named(self, label: str, section: str) -> list[str]:
        return [pid for pid, ns in self.names.items() if any(name_compatible(label, section, n) for n in ns)]

    def resolve(self, o: Occurrence) -> None:
        pos = SECTION_POSITION[o.section]
        named = self.named(o.label, o.section)
        # Which players started for this franchise in the label's weeks, and in how many with the same points?
        hits: Counter = Counter()
        started: Counter = Counter()
        for week, pts in o.weeks.items():
            for pid, spts in self.starts.get((o.season, o.franchise, week), {}).items():
                started[pid] += 1
                if spts == pts:
                    hits[pid] += 1
        confirmed = [pid for pid in named if hits[pid]]
        if len(confirmed) == 1:
            o.player_id, o.method = confirmed[0], "name+points"
            missed = len(o.weeks) - hits[confirmed[0]]
            if missed:
                o.method += f" ({missed} of {len(o.weeks)} weeks differ)"
            return
        if len(confirmed) > 1:
            o.problem = "several name-compatible players match the points"
            o.suggestion = ", ".join(sorted(confirmed))
            return
        # The named player started for this team in every one of the label's weeks, but every week's points differ
        # (a scoring error in the workbook, e.g. 2025 NH Wk 10 Demercado 7 vs 10, decisions §6).
        every_week = [pid for pid in named if started[pid] == len(o.weeks)]
        if len(every_week) == 1:
            o.player_id, o.method = every_week[0], f"name+week (points differ in all {len(o.weeks)} weeks)"
            return
        all_weeks = [pid for pid, n in hits.items() if n == len(o.weeks) and self.position[pid] == pos]
        close = [pid for pid in all_weeks if any(close_spelling(o.label, o.section, n) for n in self.names[pid])]
        if len(all_weeks) == 1 and close:
            o.player_id, o.method = close[0], f"points+close-spelling ({self.full[close[0]]})"
            return
        o.problem = (
            "name matches no player who started for this team with these points"
            if named
            else "label matches no player name"
        )
        if len(all_weeks) == 1:
            o.suggestion = f"{all_weeks[0]} (points match all {len(o.weeks)} weeks)"
        elif named:
            o.suggestion = "name-compatible: " + ", ".join(sorted(named))


def run() -> tuple[list[Occurrence], list[dict]]:
    r = Resolver()
    occs = r.occurrences()
    # Kasey's resolutions (source=manual) win; no workbook row is generated for those keys.
    manual = {
        (m["alias"], int(m["season"]) if m["season"] else None, m["franchise_id"] or None): m["player_id"]
        for m in read_table(DATA / "player_aliases.csv")
        if m["source"] == "manual"
    }
    for o in occs:
        pid = manual.get((o.label, o.season, o.franchise))
        if pid:
            o.player_id, o.method = pid, "manual"
        else:
            r.resolve(o)
    # A team-season can't use one label for two different players (PK alias+season+franchise).
    by_key: dict[tuple, set[str]] = defaultdict(set)
    for o in occs:
        if o.player_id:
            by_key[(o.label, o.season, o.franchise)].add(o.player_id)
    for o in occs:
        if o.player_id and len(by_key[(o.label, o.season, o.franchise)]) > 1:
            o.problem, o.suggestion = "label used for two players in one team-season", o.player_id
            o.player_id = None
    rows = [r_ for r_ in read_table(DATA / "player_aliases.csv") if r_["source"] != "workbook"]
    for r_ in rows:
        r_["season"] = int(r_["season"]) if r_["season"] else None
        r_["franchise_id"] = r_["franchise_id"] or None
        r_["note"] = r_["note"] or None
    seen = set()
    for o in occs:
        key = (o.label, o.season, o.franchise)
        if o.player_id and o.method != "manual" and key not in seen:
            seen.add(key)
            rows.append({"alias": o.label, "season": o.season, "franchise_id": o.franchise,
                         "player_id": o.player_id, "source": "workbook", "note": o.method})  # fmt: skip
    return occs, rows


def write_doc(occs: list[Occurrence]) -> None:
    review = [o for o in occs if not o.player_id]
    methods = Counter(o.method.split(" (")[0] for o in occs if o.player_id)
    differ = [o for o in occs if o.player_id and "differ" in o.method]
    lines = [
        "# Workbook player labels → player_id",
        "",
        "*Generated by `python -m ingest.aliases`; do not hand-edit.* Every workbook label is mapped per",
        "(label, season, franchise), confirmed against the starts of the same franchise and week: Drive for",
        "2011–2024, ESPN for 2025 (same points, or for `name+week` the same week only). Rules: `ingest/aliases.py`.",
        "",
        f"**{len(occs)} label occurrences; {len(occs) - len(review)} resolved "
        f"({', '.join(f'{k} {v}' for k, v in sorted(methods.items()))}); {len(review)} need Kasey.**",
        "",
        f"## Needs review ({len(review)})",
        "",
        "| Season | Team | Section | Label | Weeks (pts) | Problem | Suggestion |",
        "|---|---|---|---|---|---|---|",
    ]
    for o in sorted(review, key=lambda o: (o.season, o.franchise, o.section, o.label)):
        wk = ", ".join(f"{w}:{p:g}" for w, p in sorted(o.weeks.items()))
        lines.append(
            f"| {o.season} | {o.franchise} | {o.section} | `{o.label}` | {wk} | {o.problem} | {o.suggestion} |"
        )
    lines += [
        "",
        f"## Resolved, but some weeks' points differ from the starts ({len(differ)})",
        "",
        "The player is certain (name + other weeks match); the differing weeks are scoring discrepancies, already",
        "covered by the Drive-vs-workbook reconciliation (2011–2024) or decisions §6 (2025).",
        "",
        "| Season | Team | Label | player_id | Note |",
        "|---|---|---|---|---|",
    ]
    lines += [f"| {o.season} | {o.franchise} | `{o.label}` | {o.player_id} | {o.method} |" for o in differ]
    DOC.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    REVIEW_CSV.parent.mkdir(parents=True, exist_ok=True)
    with REVIEW_CSV.open("w", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["season", "franchise_id", "section", "label", "weeks", "problem", "suggestion", "player_id"])
        for o in review:
            w.writerow([o.season, o.franchise, o.section, o.label, dict(sorted(o.weeks.items())), o.problem,
                        o.suggestion, ""])  # fmt: skip


def main() -> int:
    occs, rows = run()
    write_table("player_aliases", rows)
    write_doc(occs)
    review = sum(1 for o in occs if not o.player_id)
    print(f"aliases: {len(occs)} label occurrences, {len(occs) - review} resolved, {review} need review")
    print(f"aliases: wrote data/player_aliases.csv ({len(rows)} rows) and {DOC.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
