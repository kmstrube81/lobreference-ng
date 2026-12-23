"""Phase 2c: award votes from the workbook side panels (2024 on; Drive DATA_Awards stops at 2023).

Run by `python -m ingest.drive` after the Drive awards. The parser was proven on 2023 against DATA_Awards
(tests/test_workbook_awards.py): MVP and Owner of the Year match vote for vote, in the same order, and the Hall of
Fame yes votes match too. Panels (column AM unless noted; the layout in docs/data-audit.md §2):

  MVP Voting / Owner of the Year   header row: title | Team | BB RM NH 499 CC Arms BR LM (voters) | Total; one row
                                   per nominee: name | team | the points each voter gave (5/3/1; 2024 has 0.5 for a
                                   split 3rd choice, Kasey 2026-12-03). One vote per non-empty cell, ordered by voter
                                   column then points (Drive's order). The Total column must equal the row sum.
  Hall of Fame                     rows: name | POS | yes votes | team, plus free-text lines ("Andrew Luck - 3 votes",
                                   "Jimmy Graham, Stephen Gostkowski 5 votes"). One vote of 1 per yes (Drive never
                                   recorded "no" votes; its 0-value rows are inductee blurbs, absent from the panels).
                                   "X NO: a, b" lines are checked: yes + no must equal 8 owners.
  Draft Dud (Baker Mayfield)       the next row names the player: one vote of 1
  Kareem Hunt Rookie of the Year   same (award ROOKIE, new in 2025, Kasey 2026-12-03)
  Jay Cutler Award (column AN)     nominee text as written (Kasey: no reformatting); the lines under it are the blurb

OOTY nominees are stored as the owner's display name (owners.name, e.g. "Mr. Marshalls", as Drive did), found from
the nominee's team and owner_tenure. A nominee without a team is either already a pseudonym (the committed workbook:
ingest/owner_names.py rewrites real names on upload) or a first name matched to the one panel row in 2023–2025 that
has both. Anything the parser can't read unambiguously stops the import.

Seasons: every season sheet from 2024 on that has award panels (`panel_seasons()`), so an uploaded workbook (inbox,
Phase 5b) brings in a new season's votes once the record keeper adds the panels; a sheet without them is noted and
skipped. Once one award panel is there, MVP, OOTY, Hall of Fame and Draft Dud must all be (as in every season so far).
"""

from __future__ import annotations

import re

import openpyxl

from ingest.common import norm
from ingest.workbook import WORKBOOK

FIRST_SEASON = 2024  # Drive DATA_Awards has 2011-2023
PROOF_SEASON = 2023
NAME_COL, TEAM_COL = 38, 40  # AM, AO (0-based)
VOTERS = ("BB", "RM", "NH", "499", "CC", "Arms", "BR", "LM")
FIRST_VOTER_COL = 41  # AP
TOTAL_COL = FIRST_VOTER_COL + len(VOTERS)  # AX
NUM_OWNERS = 8
TITLES = {
    "MVP Voting": "MVP",
    "Owner of the Year": "OOTY",
    "Hall of Fame": "HOF",
    "Draft Dud of the Year (Baker Mayfield Trophy)": "BAKER",
    "Kareem Hunt Rookie of the Year": "ROOKIE",
}
TEAM_ALIASES = {"Arm": "Arms"}
SUFFIX_RE = re.compile(r",?\s+(Jr\.?|Sr\.?|II|III|IV|V)$")
HOF_LINE_RE = re.compile(r"^(?P<name>.*?)\s*-?\s*(?:(?P<n>\d+)\s+votes?)?$")


class AwardPanelError(RuntimeError):
    pass


def _num(v):
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return int(v) if float(v).is_integer() else float(v)
    return None


def _text(v) -> str:
    return " ".join(str(v).split()) if v not in (None, "") else ""


class Names:
    """Player and owner lookups shared by the workbook panels and the Issue forms (ingest/forms.py)."""

    def __init__(self, players: list[dict], owners: list[dict], tenure: list[dict]) -> None:
        self.owner_name = {o["owner_id"]: o["name"] for o in owners}
        self.tenure = tenure
        self.by_name: dict[str, list[str]] = {}
        for p in players:
            for key in {norm(p["full_name"]), norm(SUFFIX_RE.sub("", p["full_name"]))}:
                self.by_name.setdefault(key, []).append(p["player_id"])
        self.full = {p["player_id"]: p["full_name"] for p in players}
        self.notes: list[str] = []

    def player(self, name: str, where: str, fuzzy: bool = True) -> str:
        """Exact name (ignoring case, punctuation, suffix; "Cowboys" = "Cowboys DST"), else one player within two
        letters of it ("Jayhmr Gibbs"), which is logged. Anything else stops the import. With fuzzy=False (the Issue
        forms, where the submitter can fix it) a near miss is an error that suggests the name instead."""
        base = norm(SUFFIX_RE.sub("", name))
        hits = sorted(set(self.by_name.get(base, []) + self.by_name.get(base + "dst", [])))
        if len(hits) == 1:
            return hits[0]
        if not hits:
            from ingest.aliases import edit_distance

            hits = sorted({pid for k, ps in self.by_name.items() for pid in ps if edit_distance(k, base) <= 2})
            if len(hits) == 1 and fuzzy:
                self.notes.append(f"{where}: {name!r} read as {self.full[hits[0]]} (spelling within 2 letters)")
                return hits[0]
            if hits:
                raise AwardPanelError(f"{where}: no player named {name!r}; did you mean "
                                      f"{' or '.join(self.full[h] for h in hits)}?")  # fmt: skip
            raise AwardPanelError(f"{where}: no player named {name!r} in players.csv")
        raise AwardPanelError(f"{where}: {name!r} could be any of {', '.join(hits)}")

    def owner(self, franchise: str, season: int, where: str) -> str:
        """Owner of the franchise at the end of the regular season (week 14)."""
        found = [
            t["owner_id"]
            for t in self.tenure
            if t["franchise_id"] == franchise
            and (t["start_season"], t["start_week"]) <= (season, 14)
            and (t["end_season"] is None or (season, 14) <= (t["end_season"], t["end_week"]))
        ]
        if len(found) != 1:
            raise AwardPanelError(f"{where}: {franchise} has owners {found} in {season}")
        return found[0]


class Panels(Names):
    def __init__(self, players: list[dict], owners: list[dict], tenure: list[dict], wb=None) -> None:
        super().__init__(players, owners, tenure)
        self.wb = wb or openpyxl.load_workbook(WORKBOOK, read_only=True, data_only=True)
        self._grids: dict[int, list[list]] = {}

    def grid(self, season: int) -> list[list]:
        """The season sheet's cells; [] when the workbook has no sheet for it (a season kept only through ESPN
        and the Issue forms)."""
        if season not in self._grids:
            ws = self.wb[str(season)] if str(season) in self.wb.sheetnames else None
            self._grids[season] = [list(r) for r in ws.iter_rows(values_only=True)] if ws else []
        return self._grids[season]

    def cell(self, season: int, r: int, c: int):
        g = self.grid(season)
        return g[r][c] if r < len(g) and c < len(g[r]) else None

    # ------------------------------------------------------------ panels
    def titles(self, season: int) -> dict[str, int]:
        out = {}
        for r, row in enumerate(self.grid(season)):
            t = _text(row[NAME_COL]) if len(row) > NAME_COL else ""
            if t in TITLES:
                if TITLES[t] in out:
                    raise AwardPanelError(f"{season}: two {t!r} panels")
                out[TITLES[t]] = r
        return out

    def ranked(self, season: int, award: str, r0: int, first_names: dict[str, str]) -> list[dict]:
        """MVP / OOTY grid. Returns votes in Drive order: voter column, then points (high first), then row."""
        header = [_text(self.cell(season, r0, FIRST_VOTER_COL + i)) for i in range(len(VOTERS))]
        if tuple(header) != VOTERS or _text(self.cell(season, r0, TOTAL_COL)) != "Total":
            raise AwardPanelError(f"{season} {award}: unexpected voter header {header}")
        rows, blank, r = [], 0, r0 + 1
        while blank < 2:
            name = _text(self.cell(season, r, NAME_COL))
            if not name:
                blank += 1
                r += 1
                continue
            if name in TITLES:
                break
            blank = 0
            where = f"{season} {award} row {r + 1}"
            votes = [_num(self.cell(season, r, FIRST_VOTER_COL + i)) for i in range(len(VOTERS))]
            total = _num(self.cell(season, r, TOTAL_COL))
            if total != sum(v for v in votes if v is not None):
                raise AwardPanelError(f"{where}: {name} total {total} != sum of votes {votes}")
            team = TEAM_ALIASES.get(_text(self.cell(season, r, TEAM_COL)), _text(self.cell(season, r, TEAM_COL)))
            row = {"name": name, "votes": votes, "row": r}
            if award == "OOTY":
                by_pseudonym = [oid for oid, n in self.owner_name.items() if n == name]
                if by_pseudonym and not team:  # ingest/owner_names.py wrote the owner's pseudonym (no team given)
                    oid = by_pseudonym[0]
                    row.update(nominee=name, owner_id=oid, player_id=None)
                    rows.append(row)
                    r += 1
                    continue
                if not team:
                    team = first_names.get(name.split()[0])
                    if team is None:
                        raise AwardPanelError(f"{where}: {name!r} has no team and no unique first-name match")
                    self.notes.append(f"{where}: {name!r} (no team) is the {team} owner by first name")
                oid = self.owner(team, season, where)
                row.update(nominee=self.owner_name[oid], owner_id=oid, player_id=None)
            else:
                row.update(nominee=name, owner_id=None, player_id=self.player(name, where))
            rows.append(row)
            r += 1
        out = []
        for i in range(len(VOTERS)):
            cast = [(row, row["votes"][i]) for row in rows if row["votes"][i] is not None]
            for row, v in sorted(cast, key=lambda x: (-x[1], x[0]["row"])):
                out.append({"award": award, "nominee": row["nominee"], "player_id": row["player_id"],
                            "owner_id": row["owner_id"], "vote_value": v, "blurb": None})  # fmt: skip
        return out

    def hall_of_fame(self, season: int, r0: int, r_end: int) -> list[dict]:
        yes: dict[str, int] = {}
        no: dict[str, int] = {}
        for r in range(r0 + 1, r_end):
            name, count = _text(self.cell(season, r, NAME_COL)), _num(self.cell(season, r, NAME_COL + 3))
            if name and count is not None:
                yes[name] = count
            for c in range(NAME_COL + 1, TOTAL_COL + 3):
                t = _text(self.cell(season, r, c))
                if not t or t.startswith("*") or (c == NAME_COL + 3 and count is not None):
                    continue
                if " NO:" in t:
                    who, _, voters = t.partition(" NO:")
                    no[who.strip()] = len([v for v in voters.split(",") if v.strip()])
                elif "vote" in t:
                    pending = []
                    for seg in (s.strip() for s in t.split(",")):
                        m = HOF_LINE_RE.match(seg)
                        if not m or not m.group("name"):
                            raise AwardPanelError(f"{season} HOF row {r + 1}: can't read {t!r}")
                        pending.append(m.group("name"))
                        if m.group("n"):
                            for n in pending:
                                yes[n] = int(m.group("n"))
                            pending = []
                    if pending:
                        raise AwardPanelError(f"{season} HOF row {r + 1}: {pending} have no vote count in {t!r}")
        out = []
        for name, n in yes.items():
            pid = self.player(name, f"{season} HOF")
            nos = [k for k in no if norm(k) in (norm(name), norm(name.split()[-1]))]
            if nos and n + no[nos[0]] != NUM_OWNERS:
                raise AwardPanelError(f"{season} HOF {name}: {n} yes + {no[nos[0]]} no != {NUM_OWNERS}")
            out += [{"award": "HOF", "nominee": name, "player_id": pid, "owner_id": None, "vote_value": 1,
                     "blurb": None}] * n  # fmt: skip
        unmatched = [k for k in no if not any(norm(k) in (norm(y), norm(y.split()[-1])) for y in yes)]
        if unmatched:
            raise AwardPanelError(f"{season} HOF: NO lines for {unmatched} but no yes count")
        return out

    def single(self, season: int, award: str, r0: int) -> list[dict]:
        """Baker Mayfield / Rookie: the next non-empty name cell is the winner (one player)."""
        for r in range(r0 + 1, r0 + 4):
            name = _text(self.cell(season, r, NAME_COL))
            if name:
                pid = self.player(name, f"{season} {award} row {r + 1}")
                return [{"award": award, "nominee": name, "player_id": pid, "owner_id": None, "vote_value": 1,
                         "blurb": None}]  # fmt: skip
        raise AwardPanelError(f"{season} {award}: no winner under the title")

    def cutler(self, season: int) -> list[dict]:
        g = self.grid(season)
        starts = [
            r for r, row in enumerate(g) if len(row) > NAME_COL + 1 and _text(row[NAME_COL + 1]) == "Jay Cutler Award"
        ]
        if len(starts) != 1:
            raise AwardPanelError(f"{season}: {len(starts)} 'Jay Cutler Award' panels")
        r = starts[0] + 1
        nominee = _text(self.cell(season, r, NAME_COL + 1))
        lines = []
        r += 1
        while _text(self.cell(season, r, NAME_COL + 1)):
            lines.append(_text(self.cell(season, r, NAME_COL + 1)))
            r += 1
        if not nominee or not lines:
            raise AwardPanelError(f"{season}: Jay Cutler Award panel has no nominee or writeup")
        return [{"award": "CUTLER", "nominee": nominee, "player_id": None, "owner_id": None, "vote_value": 1,
                 "blurb": " ".join(lines)}]  # fmt: skip

    def first_names(self, seasons) -> dict[str, str]:
        """First name -> team from OOTY rows that have both, across the given seasons; ambiguous names dropped."""
        seen: dict[str, set[str]] = {}
        for s in seasons:
            r0 = self.titles(s).get("OOTY")
            for r in range(r0 + 1, r0 + 12) if r0 is not None else ():
                name, team = _text(self.cell(s, r, NAME_COL)), _text(self.cell(s, r, TEAM_COL))
                if name and team and name not in TITLES:
                    seen.setdefault(name.split()[0], set()).add(TEAM_ALIASES.get(team, team))
        return {k: next(iter(v)) for k, v in seen.items() if len(v) == 1}

    def season(self, season: int, first_names: dict[str, str]) -> list[dict]:
        t = self.titles(season)
        missing = {"MVP", "OOTY", "HOF", "BAKER"} - set(t)
        if missing:
            raise AwardPanelError(f"{season}: no {sorted(missing)} panel")
        votes = self.ranked(season, "MVP", t["MVP"], first_names)
        votes += self.ranked(season, "OOTY", t["OOTY"], first_names)
        votes += self.hall_of_fame(season, t["HOF"], t["BAKER"])
        votes += self.cutler(season)
        votes += self.single(season, "BAKER", t["BAKER"])
        if "ROOKIE" in t:
            votes += self.single(season, "ROOKIE", t["ROOKIE"])
        return [{**v, "season": season} for v in votes]


def panel_seasons(panels: Panels, note=lambda _m: None) -> list[int]:
    out = []
    for name in panels.wb.sheetnames:
        if name.isdigit() and int(name) >= FIRST_SEASON:
            if panels.titles(int(name)):
                out.append(int(name))
            else:
                note(f"awards {name}: no award panels in the workbook yet")
    return sorted(out)


def build(tables: dict[str, list[dict]], note, seasons=None) -> list[int]:
    """Append the panels' votes; returns the seasons read (the Issue forms skip them)."""
    panels = Panels(tables["players"], tables["owners"], tables["owner_tenure"])
    if seasons is None:
        seasons = panel_seasons(panels, note)
    first = panels.first_names((PROOF_SEASON, *seasons))
    next_id = max(v["vote_id"] for v in tables["award_votes"]) + 1
    for s in seasons:
        for v in panels.season(s, first):
            tables["award_votes"].append({"vote_id": next_id, **v})
            next_id += 1
    for n in panels.notes:
        note(f"awards {n}")
    return seasons
