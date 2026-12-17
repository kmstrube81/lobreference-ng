"""Phase 6 parity: the new site's JSON against the Google Sheets the legacy pages read, every season 2011-2024.

The legacy pages (data/raw/legacy/codepen/) built Standings from each season's Standings tab, the Scoreboard from
DATA_Boxscore Finals, Playoffs from DATA_Boxscore_Playoffs Final and the award pages from DATA_Awards. Every
difference between those and the site must be a correction or decision Kasey made (data/corrections.yaml,
docs/decisions.md); anything else fails. Players' totals are compared tab by tab in tests/test_player_stats.py.
docs/parity.md is the page-by-page checklist.
"""

from __future__ import annotations

from collections import defaultdict

import pytest

from build import build
from ingest.common import DATA, RAW, read_kv, read_table

IDX = RAW / "drive" / "indexes"
SEASONS = range(2011, 2025)
AWARD = {"Owner of the Year": "OOTY", "Hall of Fame": "HOF", "Jay Cutler Award": "CUTLER",
         "Baker Mayfield Award": "BAKER"}  # fmt: skip
STANDING = {"wins": "wins", "losses": "losses", "pointsfor": "pf_raw", "pointsagainst": "pa_raw",
            "divwins": "div_wins", "divlosses": "div_losses", "homewins": "home_wins", "homelosses": "home_losses",
            "awaywins": "away_wins", "awaylosses": "away_losses"}  # fmt: skip

# Every expected difference, with the correction or decision behind it.
EXPECTED = {
    # 2011: one division, so no division record (decisions §3); the legacy tab counted every game.
    **{
        f"2011 standings {c} {f}": "2011 has no divisions"
        for c in ("NH", "CC", "RM", "499")
        for f in ("divwins", "divlosses")
    },  # fmt: skip
    # corrections.yaml: 2017 wk 13 499 final typo in Drive Finals (126, not 108), and the standings that follow.
    "2017 final wk 13 499 @ NH": "correction: Finals typo",
    "2017 standings 499 pointsfor": "correction: Finals typo",
    "2017 standings NH pointsagainst": "correction: Finals typo",
    # corrections.yaml: 2017 Fifth place, BB (seed 5) is home, so both games have the sides the other way round.
    "2017 playoff Fifth BB @ CC 119-90": "correction: BB home",
    "2017 playoff Fifth BB @ CC 71-72": "correction: BB home",
    # corrections.yaml: 2021 Fifth place wk 15, Arms final = the sum of its entries (84, not 81).
    "2021 playoff Fifth Arms @ 499 81-101": "correction: Arms 84",
    # corrections.yaml: 2022 wk 1 Arms final 3 low in Drive Finals (126), and the standings that follow.
    "2022 final wk 1 RM @ Arms": "correction: Finals 3 low",
    "2022 standings Arms pointsfor": "correction: Finals 3 low",
    "2022 standings RM pointsagainst": "correction: Finals 3 low",
    # decisions §6 2024: the legacy tab counted BB v NH's semifinal as a regular-season game (BB 11-3, NH 8-6).
    **{
        f"2024 standings BB {f}": "2024 semifinal"
        for f in ("wins", "pointsfor", "pointsagainst", "divwins", "homewins")
    },  # fmt: skip
    **{
        f"2024 standings NH {f}": "2024 semifinal"
        for f in ("losses", "pointsfor", "pointsagainst", "divlosses", "awaylosses")
    },  # fmt: skip
    # 2024 award votes come from the Weekly Scoring workbook (Phase 2c); DATA_Awards stops at 2023.
    "2024 awards": "workbook panels",
}


@pytest.fixture(scope="module")
def files():
    return build.Site(build.load_db()).build()


@pytest.fixture(scope="module")
def code():
    names = {r["team_name"]: r["franchise_id"] for r in read_table(DATA / "franchise_seasons.csv")}
    names.update({r["name"]: r["franchise_id"] for r in read_table(DATA / "franchises.csv")})
    return {"Boneheads": "BONE", "Knuckleheads": "KNUCK", **names}  # Pro Bowl sides


def differences(files, code, year: int) -> set[str]:
    out = set()
    tab = read_kv(RAW / "drive" / "seasons" / f"DATA_{year} - Standings.csv")
    for r in files[f"seasons/{year}.json"]["standings"]:
        for legacy, new in STANDING.items():
            v = tab.get(f"team{r['franchise_id']}{legacy}")
            if v not in (None, "") and r[new] != int(float(v)):
                out.add(f"{year} standings {r['franchise_id']} {legacy}")

    games = {}
    for k, box in files.items():
        if k.startswith(f"boxscores/{year}-"):
            for g in box["games"]:
                games[(box["week"], g["away"]["franchise_id"], g["home"]["franchise_id"])] = (
                    g["away"]["final"],
                    g["home"]["final"],
                )
    legacy_games = [r for r in read_table(IDX / "DATA_Boxscore - Finals.csv") if r["Year"] == str(year)]
    assert len(legacy_games) == len(games), year
    for r in legacy_games:
        key = (int(r["Week"]), code[r["Away Team"]], code[r["Home Team"]])
        if games.get(key) != (int(float(r["Away Team Score"])), int(float(r["Home Team Score"]))):
            out.add(f"{year} final wk {key[0]} {key[1]} @ {key[2]}")

    playoff = defaultdict(list)
    for g in files.get(f"playoffs/{year}.json", {}).get("games", []):
        playoff[(g["away"]["side"], g["home"]["side"])].append((g["away"]["final"], g["home"]["final"]))
    types = {g["type_code"]: g["type"] for g in files.get(f"playoffs/{year}.json", {}).get("games", [])}
    for r in read_table(IDX / "DATA_Boxscore_Playoffs - Final.csv"):
        if r["Year"] != str(year):
            continue
        a, h = code[r["Away Team"]], code[r["Home Team"]]
        score = (int(float(r["Away Team Score"])), int(float(r["Home Team Score"])))
        if score not in playoff[(a, h)]:
            out.add(f"{year} playoff {types.get(int(r['Type']), r['Type'])} {a} @ {h} {score[0]}-{score[1]}")

    legacy_votes: dict = defaultdict(float)
    for r in read_table(IDX / "DATA_Awards - Sheet1.csv"):
        if r["award year"] == str(year):
            legacy_votes[(AWARD.get(r["award name"], r["award name"]), r["name"])] += float(r["vote value"] or 0)
    votes = {(a["award"], n["nominee"]): n["total"] for a in files["awards.json"] if a["season"] == year
             for n in a["nominees"]}  # fmt: skip
    if votes.keys() != legacy_votes.keys() or any(abs(votes[k] - legacy_votes[k]) > 1e-9 for k in votes):
        out.add(f"{year} awards")
    return out


@pytest.mark.parametrize("year", SEASONS)
def test_legacy_sheets_match_except_corrections(files, code, year):
    expected = {k for k in EXPECTED if k.startswith(f"{year} ")}
    assert differences(files, code, year) == expected
