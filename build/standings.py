"""Phase 3b: standings ranks and playoff seeding from the League Constitution (decisions §3).

Source: `data/raw/drive/markdown/League of the Brothers Constitution.md`, Amendment 3 (2019), "Playoff Seeding
Tiebreaker":

  1. Best record                     5. Most points scored in season
  2. Head-to-head percentage         6. Most points allowed in season
  3. Division record (not for an     7. Strength of schedule
     interdivision tiebreaker)       8. Coin flip
  4. Average points scored in head-to-head games, not counting home field advantage points

  "If there are at least three teams involved in the tiebreaker, follow the tiebreaker steps until one or more teams
  are eliminated in a step. Any remaining teams start the tiebreaker process over with Step 1."

Read here as: at the first step that separates the tied group, the teams with the best value go on (and restart at
step 1 among themselves); the rest are ranked after them, also from step 1. A step that can't be computed for the
group (head-to-head when some tied team never played the others) is skipped. Steps 7 and 8 aren't computable from the
data (strength of schedule is undefined; a coin flip is an event): reaching them raises TiebreakError so Kasey can
rule.

Points in steps 5–6 are raw (starters only, like step 4 and the legacy `pointsfor`).

Seeding ("Championship Playoff Seeding"): each division ranked 1st–4th with the tiebreaker; the division winners are
seeds #1 and #2 (tiebreaker between them), #3 the better second-place team, #4 the better of the other second-place
team and the third-place team of #3's division; the rest are seeded after them with the same tiebreaker (Amendment 5).
Applies from 2019. Before that the league used ESPN's default tiebreaker (Kasey, 2026-12-04), which isn't
reimplemented: build.py uses the recorded seeds for 2011-2018.
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field

AMENDMENT_3 = 2019  # before this the league used ESPN's default tiebreaker (Kasey, 2026-12-04); not coded


class TiebreakError(RuntimeError):
    pass


@dataclass
class Team:
    code: str
    division: str | None
    wins: int = 0
    games: int = 0
    div_wins: int = 0
    div_games: int = 0
    pf_raw: int = 0
    pa_raw: int = 0
    # opponent -> list of (won, own raw points)
    vs: dict[str, list[tuple[bool, int]]] = field(default_factory=lambda: defaultdict(list))


def _pct(w: int, g: int) -> float | None:
    return w / g if g else None


def _h2h(t: Team, group: list[Team]) -> list[tuple[bool, int]]:
    return [r for o in group if o.code != t.code for r in t.vs.get(o.code, [])]


STEPS = ("record", "head-to-head", "division record", "head-to-head points", "points scored", "points allowed")


def _value(step: str, t: Team, group: list[Team]):
    if step == "record":
        return _pct(t.wins, t.games)
    if step == "head-to-head":
        h = _h2h(t, group)
        return _pct(sum(w for w, _ in h), len(h))
    if step == "division record":
        return _pct(t.div_wins, t.div_games)
    if step == "head-to-head points":
        h = _h2h(t, group)
        return sum(p for _, p in h) / len(h) if h else None
    if step == "points scored":
        return t.pf_raw
    if step == "points allowed":
        return t.pa_raw
    raise ValueError(step)


class Standings:
    def __init__(self, season: int, teams: list[Team]) -> None:
        self.season = season
        self.teams = {t.code: t for t in teams}
        self.notes: list[str] = []

    def rank(self, group: list[Team]) -> list[Team]:
        if len(group) <= 1:
            return list(group)
        same_division = len({t.division for t in group}) == 1 and group[0].division is not None
        for step in STEPS:
            if step == "division record" and not same_division:
                continue
            vals = {t.code: _value(step, t, group) for t in group}
            if any(v is None for v in vals.values()):
                continue  # not computable for this group (e.g. teams that never met)
            if len(set(vals.values())) == 1:
                continue
            best = max(vals.values())
            top = [t for t in group if vals[t.code] == best]
            rest = [t for t in group if vals[t.code] != best]
            if step != "record":
                names = ", ".join(sorted(t.code for t in group))
                self.notes.append(f"{self.season} {{{names}}}: {'/'.join(sorted(t.code for t in top))} by {step}")
            return self.rank(top) + self.rank(rest)
        raise TiebreakError(
            f"{self.season}: {sorted(t.code for t in group)} tied through step 6 (points allowed); steps 7 (strength "
            "of schedule) and 8 (coin flip) need Kasey's ruling"
        )

    def divisions(self) -> dict[str, list[Team]]:
        by: dict[str, list[Team]] = defaultdict(list)
        for t in sorted(self.teams.values(), key=lambda t: t.code):
            by[t.division].append(t)
        return {d: self.rank(ts) for d, ts in sorted(by.items())}

    def seeds(self) -> list[Team]:
        divs = self.divisions()
        if list(divs) == [None]:
            return divs[None]
        if len(divs) != 2:
            raise TiebreakError(f"{self.season}: seeding expects two divisions, got {list(divs)}")
        (a, da), (b, db) = divs.items()
        order = self.rank([da[0], db[0]])
        third = self.rank([da[1], db[1]])[0]
        other_second = db[1] if third is da[1] else da[1]
        third_div = da if third is da[1] else db
        fourth = self.rank([other_second, third_div[2]])[0] if len(third_div) > 2 else other_second
        order += [third, fourth]
        order += self.rank([t for t in self.teams.values() if t not in order])
        return order


def build(season: int, team_games: list[dict], divisions: dict[str, str | None]) -> Standings:
    """team_games: v_team_games rows (franchise_id, opponent, win, pf_raw, division_game)."""
    teams = {code: Team(code, div) for code, div in divisions.items()}
    for g in team_games:
        t = teams[g["franchise_id"]]
        t.games += 1
        t.wins += g["win"]
        t.pf_raw += g["pf_raw"]
        t.pa_raw += g["pa_raw"]
        if g["division_game"]:
            t.div_games += 1
            t.div_wins += g["win"]
        t.vs[g["opponent"]].append((bool(g["win"]), g["pf_raw"]))
    return Standings(season, list(teams.values()))
