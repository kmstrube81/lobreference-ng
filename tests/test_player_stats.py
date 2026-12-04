"""Phase 3b part 2 golden tests: player stats, personal bests, award badges, team and owner totals vs the legacy Drive
derived sheets (Player_Index Scoring tabs, players-sample / teams / owners Stats tabs).

Every remaining difference is listed here with its reason (a documented correction or legacy bug); anything else fails.
"""

from __future__ import annotations

import csv
from pathlib import Path

import pytest

from build import aggregates, build, players
from ingest.common import RAW, slug

IDX = RAW / "drive" / "indexes"
LEGACY_LAST = {"reg": 2024, "post": 2023}
# Players whose legacy numbers predate a data/corrections.yaml fix (decisions §6):
CORRECTED = {
    "reg": {"justin-tucker", "blake-grupe", "greg-olsen", "matt-prater", "matt-bryant"},  # bs11016, bs11070, ...
    "post": {"dalvin-cook"},  # bs1113 13 -> 14 (2020 Becker Bowl)
}
# Regular-season ranks compared per season only (all-time and franchise ranks carry the effects below), except
# seasons that can't match: corrected points (2017) and the 2024 tab counting a semifinal; PosRank also differs where
# Terrelle Pryor is a QB in Player_Index but a WR here (2013, 2016).
RANK_SKIP = {"Rank": {2017, 2024}, "PosRank": {2013, 2016, 2017, 2024}}


def _kv(path: Path) -> dict[str, str]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return {r[0]: r[1] for r in csv.reader(fh) if len(r) >= 2}


@pytest.fixture(scope="module")
def db():
    return build.load_db()


@pytest.fixture(scope="module")
def starts(db):
    return build.q(db, "SELECT * FROM v_starts")


@pytest.fixture(scope="module")
def position(db):
    return {p["player_id"]: p["position"] for p in build.q(db, "SELECT * FROM players")}


def _legacy_mode(starts: list[dict], last: int) -> list[dict]:
    """Our starts as the legacy tab saw them: seasons up to `last`, and the 2024 week-15 NH-BB semifinal counted as a
    regular-season game (the DATA_2024 bug fixed in decisions §6)."""
    out = []
    for s in starts:
        if s["season"] > last:
            continue
        if (
            s["season"] == 2024
            and s["kind"] == "post"
            and s["type_code"] == 2
            and {s["team"], s["opponent"]} == {"NH", "BB"}
        ):
            s = {**s, "kind": "reg", "type_code": None}
        out.append(s)
    return out


@pytest.mark.parametrize("scope,tab", [("reg", "Scoring"), ("post", "Playoff Scoring")])
def test_player_index_tabs(scope, tab, starts, position):
    ours = players.stats(_legacy_mode(starts, LEGACY_LAST[scope]), position)[scope]
    diffs, compared = [], 0
    with (IDX / f"DATA_Player_Index - {tab}.csv").open(encoding="utf-8-sig", newline="") as fh:
        for r in csv.DictReader(fh):
            pid = slug(r["Name"])
            assert pid in position, r["Name"]
            if pid in CORRECTED[scope]:
                continue
            for col in r:
                if not col.endswith("Points"):
                    continue
                head = col[: -len("Points")].strip()
                if head.isdigit() and len(head) == 4:
                    if int(head) > LEGACY_LAST[scope]:
                        continue
                    mine = ours["seasons"].get(int(head), {}).get(pid)
                else:
                    mine = ours["franchises"].get(head, {}).get(pid) if head else ours["all"].get(pid)
                for stat, field in (("Points", "points"), ("Starts", "starts"), ("Rank", "rank"),
                                    ("PosRank", "pos_rank")):  # fmt: skip
                    legacy = (r.get(f"{head} {stat}".strip()) or "").strip()
                    if not legacy or (legacy == "0" and mine is None):
                        continue
                    if scope == "reg" and stat in RANK_SKIP:
                        # all-time / franchise ranks carry the 2017 and 2024 effects; seasons as listed
                        if not (head.isdigit() and len(head) == 4) or int(head) in RANK_SKIP[stat]:
                            continue
                    compared += 1
                    got = "" if mine is None else str(mine[field])
                    if legacy.split(".")[0] != got:
                        diffs.append((r["Name"], head, stat, legacy, got))
    assert compared > 4000
    assert diffs == []


def test_personal_bests_match_samples(starts):
    bests = players.bests([s for s in starts if s["season"] <= 2024])
    for name in ("Aaron Rodgers", "Carson Steele", "Justin Tucker", "Patriots DST"):
        kv = _kv(RAW / "drive" / "players-sample" / f"DATA_{name} - Stats.csv")
        b = bests[slug(name)]
        for key, legacy in (("high", "hi"), ("low", "lo"), ("first", "first")):
            got = (b[key]["points"], b[key]["season"], b[key]["week"])
            assert got == (int(kv[f"{legacy}score"]), int(kv[f"{legacy}year"]), int(kv[f"{legacy}week"])), (name, key)
    # Legacy bug: Mahomes' Stats tab only kept his 2024 (BR) starts; his real high is 39 (2020 wk 3).
    assert (bests["patrick-mahomes"]["high"]["points"], bests["patrick-mahomes"]["high"]["season"]) == (39, 2020)


@pytest.fixture(scope="module")
def files():
    return build.Site(build.load_db()).build()


def test_award_badges_match_samples(files):
    for name in ("Aaron Rodgers", "Carson Steele", "Justin Tucker", "Patrick Mahomes", "Patriots DST"):
        kv = _kv(RAW / "drive" / "players-sample" / f"DATA_{name} - Stats.csv")
        legacy = {a.strip() for a in kv.get("awards", "").split("|") if a.strip()}
        ours = {
            f"{a['season']} {a['award']}" for a in files[f"players/{slug(name)}.json"]["awards"] if a["season"] <= 2024
        }
        assert ours == legacy, name


def test_team_and_owner_totals_match_legacy(db):
    games = [g for g in build.q(db, "SELECT * FROM v_team_games") if g["season"] <= 2024]
    teams, owners = aggregates.build(games, {}, {}, {}, build.q(db, "SELECT * FROM owner_tenure"), {})
    # DATA_2024 counted the week-15 semifinal as a regular-season game (decisions §6): BB 119 raw - NH 108 raw.
    # Legacy points are finals minus the home bonus, from the uncorrected finals: 2017 wk 13 499 108 (now 126) and
    # 2022 wk 1 Arms 123 (now 126) (data/corrections.yaml game_final).
    # The 2024 semifinal counted as BB 133 - 2 (regular-season bonus) = 131 against NH 108.
    adjust = {"BB": (1, 0, 131, 108), "NH": (0, 1, 108, 131 - 18), "499": (0, 0, -18, 0), "Arms": (0, 0, -3, 0),
              "RM": (0, 0, 0, -3)}  # fmt: skip
    owner_of = {"BB": "mr-beaters", "NH": "mr-hippos", "499": "mr-499", "Arms": "mr-armadillos", "RM": "mr-marshalls"}
    adjust |= {owner_of[k]: v for k, v in adjust.items()}
    names = {o["name"]: o["owner_id"] for o in build.q(db, "SELECT * FROM owners")}
    checks = []
    for path in sorted((RAW / "drive" / "teams").glob("* - Stats.csv")):
        kv = _kv(path)
        checks.append((kv["shortcode"], teams[kv["shortcode"]], kv))
    for path in sorted((RAW / "drive" / "owners").glob("* - Stats.csv")):
        oid = names[path.name.split("Data_")[1].split(" - ")[0]]
        # Legacy bug (audit §7 bug 2): co-ownership wasn't credited, so Annie Getchagun's CC 2017-2019 games are
        # missing from her legacy sheet.
        if oid != "annie-getchagun":
            checks.append((oid, owners[oid], _kv(path)))
    assert len(checks) == 17
    for key, t, kv in checks:
        w, lo, pf, pa = adjust.get(key, (0, 0, 0, 0))
        got = (t["wins"] + w, t["losses"] + lo, t["pf_raw"] + pf, t["pa_raw"] + pa)
        assert got == tuple(int(kv[k]) for k in ("wins", "losses", "pointsfor", "pointsagainst")), key


def test_owner_of_the_year_and_titles(files):
    owners = {o["owner_id"]: o["totals"] for o in files["owners.json"]}
    assert owners["mr-hippos"]["owner_of_the_year"] == [2011, 2015, 2017]
    assert owners["mr-marshalls"]["championships"] == [2012, 2014, 2016, 2018, 2025]
    # co-owners both get CC's games 2017 wk 3 - 2019 wk 7
    assert owners["annie-getchagun"]["wins"] + owners["annie-getchagun"]["losses"] > 7


def test_championship_run_scope(files):
    """Becker Bowl teams' winners-bracket starts: Mahomes (BB) 2021 semi 29 + final 22, 2022 semi 32 + final 22.
    The legacy Championship Scoring tab isn't compared: its season columns are shifted (2012-2013 headers lack
    PosRank) and it counts some non-finalists' semifinals (Mahomes 2019)."""
    m = files["players/patrick-mahomes.json"]["stats"]["championship"]
    assert m["seasons"] == {"2021": {**m["seasons"]["2021"], "points": 51, "starts": 2},
                            "2022": {**m["seasons"]["2022"], "points": 54, "starts": 2}}  # fmt: skip


def test_player_stats_files(files):
    reg = files["player_stats/reg.json"]
    first = reg[0]
    assert first["all"]["rank"] == 1 and set(first) >= {"player_id", "name", "position", "all", "seasons", "franchises"}
    ranks = [r["all"]["rank"] for r in reg]
    assert ranks == sorted(ranks)


def test_rank_ties_share_and_skip():
    rows = {"a": {"points": 10, "starts": 1}, "b": {"points": 8, "starts": 1}, "c": {"points": 8, "starts": 2},
            "d": {"points": 5, "starts": 1}}  # fmt: skip
    players._rank(rows, {"a": "QB", "b": "QB", "c": "RB", "d": "QB"})
    assert [(rows[p]["rank"], rows[p]["pos_rank"]) for p in "abcd"] == [(1, 1), (2, 2), (2, 1), (4, 3)]
    assert rows["c"]["avg"] == 4.0


def test_division_titles_vs_legacy_team_awards(files):
    """Legacy team Stats "<division> Champion" awards, 2012-2023 (the legacy sheets stop before 2024 was final).
    Pre-2019 division titles follow the recorded playoff seeds. The legacy sheets are wrong for the 2015 and 2017
    Knuckleheads: 499 won both (Kasey, 2026-12-04), not CC (2015) or Arms (2017)."""
    import re

    legacy_errors = {(2015, "499"), (2015, "CC"), (2017, "499"), (2017, "Arms")}
    assert {y for y in files["teams/499.json"]["totals"]["division_titles"] if y in (2015, 2017)} == {2015, 2017}
    for path in sorted((RAW / "drive" / "teams").glob("* - Stats.csv")):
        kv = _kv(path)
        code = kv["shortcode"]
        legacy = {int(y) for y in re.findall(r"(\d{4}) (?:Boneheads|Knuckleheads) Champion", kv.get("awards", ""))}
        ours = set(files[f"teams/{code}.json"]["totals"]["division_titles"])

        def keep(years: set[int], code: str = code) -> set[int]:
            return {y for y in years if 2012 <= y <= 2023 and (y, code) not in legacy_errors}

        assert keep(ours) == keep(legacy), code


def test_team_scoring_tabs(files):
    """teams/<code>.json players: per-season stats ranked among that franchise's players vs the legacy team Scoring
    tabs (2011-2024). Skipped: "#NUM!" cells (formula errors in the legacy sheet); BB/NH 2024 (the DATA_2024 week-15
    semifinal counted as a regular-season game, decisions §6); and 499 2024 ranks, which the legacy tab computed over a
    partial list (five of the 499's seven 2024 kickers have blank 2024 cells, and "#NUM!" rows drop out of its ranking),
    so e.g. Joey Slye is Rank 30 / PosRank 5 there and 33 / 7 here. Points and starts are still compared."""
    sheets = {"499": "499", "Arms": "Arms", "Beaters": "BB", "Coalition": "CC", "Hippos": "NH", "Marshalls": "RM",
              "Moose": "LM", "Raisers": "BR"}  # fmt: skip
    compared = 0
    for sheet, code in sheets.items():
        team = {p["player_id"]: p for p in files[f"teams/{code}.json"]["players"]}
        with (RAW / "drive" / "teams" / f"DATA_{sheet} - Scoring.csv").open(encoding="utf-8-sig", newline="") as fh:
            for r in csv.DictReader(fh):
                p = team.get(slug(r["Player Name"]))
                if p is None:  # listed with blank cells: never started for this franchise
                    assert not any(v.strip() for k, v in r.items() if k[:4].isdigit()), (code, r["Player Name"])
                    continue
                for col in r:
                    year = col[: -len(" Points")]
                    if not (col.endswith(" Points") and year.isdigit()) or (code in ("BB", "NH") and year == "2024"):
                        continue
                    for stat, field in (("Points", "points"), ("Starts", "starts"), ("Rank", "rank"),
                                        ("PosRank", "pos_rank")):  # fmt: skip
                        legacy = (r[f"{year} {stat}"] or "").strip()
                        if (
                            not legacy
                            or legacy == "#NUM!"
                            or (code, year, field in ("rank", "pos_rank")) == ("499", "2024", True)
                        ):
                            continue
                        compared += 1
                        assert str(p["seasons"][year][field]) == legacy.split(".")[0], (code, r["Player Name"], year)
    assert compared > 240


def test_budgets_balance(files):
    """Team budgets follow the legacy formula (teamprofile script.js:143): over every transaction, + cash received,
    - cash paid. Cash only moves between parties, so the franchises' budgets equal what the other parties (Bank, Keeper,
    ...) are net down."""
    codes = {f["franchise_id"] for f in files["index.json"]["franchises"]}
    others = 0
    for t in build.q(build.load_db(), "SELECT * FROM transactions"):
        a, b = t["party_a_cash"] or 0, t["party_b_cash"] or 0
        others += (b - a if t["party_a"] not in codes else 0) + (a - b if t["party_b"] not in codes else 0)
    assert sum(files[f"teams/{c}.json"]["totals"]["budget"] for c in codes) == -others
