"""Phase 4a: static checks on the front end (site/) and the data contract the standings page relies on.

The page itself was checked by rendering it in a headless browser (PR description); these tests keep the parts that can
break silently: missing files, bad module imports, JS syntax errors, and JSON fields the page reads.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

from build import build
from ingest.common import DATA, read_table

SITE = Path(__file__).resolve().parents[1] / "site"
PAGES = sorted(SITE.glob("*.html"))
SCRIPTS = sorted((SITE / "js").glob("*.js"))


def _local_refs(text: str) -> list[str]:
    refs = re.findall(r'(?:href|src)="([^"#?]+)', text) + re.findall(r'url\("?\.\./([^")]+)', text)
    return [r for r in refs if not re.match(r"[a-z]+:|//", r)]


@pytest.mark.parametrize("page", PAGES, ids=lambda p: p.name)
def test_page_references_exist(page):
    for ref in _local_refs(page.read_text(encoding="utf-8")):
        if ref in ("./", "feed.xml"):  # feed.xml is written by the build (build/feed.py)
            continue
        assert (SITE / ref).is_file(), f"{page.name}: {ref}"


def test_css_references_exist():
    for css in SITE.glob("css/*.css"):
        for ref in re.findall(r'url\("\.\./([^"]+)"\)', css.read_text(encoding="utf-8")):
            assert (SITE / ref).is_file(), f"{css.name}: {ref}"


@pytest.mark.parametrize("script", SCRIPTS, ids=lambda p: p.name)
def test_module_imports_resolve(script):
    for ref in re.findall(r'from "(\./[^"]+)"', script.read_text(encoding="utf-8")):
        assert (script.parent / ref).is_file(), f"{script.name}: {ref}"


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
@pytest.mark.parametrize("script", SCRIPTS, ids=lambda p: p.name)
def test_js_syntax(script, tmp_path):
    mjs = tmp_path / (script.stem + ".mjs")  # .mjs so node parses it as an ES module
    mjs.write_text(script.read_text(encoding="utf-8"), encoding="utf-8")
    res = subprocess.run(["node", "--check", str(mjs)], capture_output=True, text=True)
    assert res.returncode == 0, res.stderr


@pytest.fixture(scope="module")
def files():
    return build.Site(build.load_db()).build()


ROW = {"franchise_id", "wins", "losses", "pf_raw", "pa_raw", "div_wins", "div_losses", "home_wins", "home_losses",
       "away_wins", "away_losses", "seed", "division_rank"}  # fmt: skip


def test_index_contract(files):
    idx = files["index.json"]
    assert idx["current_season"] in idx["seasons"]
    assert {f"seasons/{y}.json" for y in idx["seasons"]} <= set(files)
    for f in idx["franchises"]:
        assert (SITE / f["logo"]).is_file(), f["logo"]


def test_standings_contract(files):
    """Fields standings.js reads, for every season: seeds 1..n in list order, division ranks 1..k per division."""
    for year in files["index.json"]["seasons"]:
        s = files[f"seasons/{year}.json"]
        assert {"teams", "standings", "divisions", "complete", "weeks_played"} <= set(s), year
        division = {t["franchise_id"]: t["division"] for t in s["teams"]}
        assert all(t["team_name"] for t in s["teams"]), year
        rows = s["standings"]
        assert all(ROW <= set(r) and r["franchise_id"] in division for r in rows), year
        assert [r["seed"] for r in rows] == list(range(1, len(rows) + 1)), year
        if s["divisions"]["a"] or s["divisions"]["b"]:
            for d in ("a", "b"):
                ranks = sorted(r["division_rank"] for r in rows if division[r["franchise_id"]] == d)
                assert ranks == list(range(1, len(ranks) + 1)), (year, d)


def test_boxscores_contract(files):
    """boxscores.js: one file per played week, nine slots a side, final = raw + bonus, winner is one of the two teams,
    every headshot path exists."""
    images = {p["player_id"]: p["image"] for p in files["players/index.json"]}
    assert files["index.json"]["images"]["placeholder"]
    for year in files["index.json"]["seasons"]:
        s = files[f"seasons/{year}.json"]
        for week in s["weeks_played"]:
            bs = files[f"boxscores/{year}-{week:02}.json"]
            assert bs["games"], (year, week)
            for g in bs["games"]:
                sides = (g["away"], g["home"])
                assert g["winner"] in {t["franchise_id"] for t in sides}, g["game_id"]
                for t in sides:
                    assert len(t["starters"]) == 9, g["game_id"]
                    assert t["final"] == t["raw"] + (t.get("bonus") or 0), g["game_id"]
                    for st in t["starters"]:
                        if st["player"] and images.get(st["player"]["player_id"]):
                            assert (SITE / images[st["player"]["player_id"]]).is_file()


def test_queries_contract(files):
    """queries.js: every played schedule game has integer finals, a week in the regular season and a winner from the
    two teams, and each team's W/L over the schedule equals its standings record (the finder's records add up). Playoff
    matchups (one row each, two-week games summed) have a winner and totals that match their games."""
    for year in files["index.json"]["seasons"]:
        s = files[f"seasons/{year}.json"]
        record = {}
        for g in s["schedule"]:
            if not g["winner"]:
                continue
            teams = (g["away_franchise"], g["home_franchise"])
            assert g["winner"] in teams, g["game_id"]
            assert isinstance(g["away_final"], int) and isinstance(g["home_final"], int), g["game_id"]
            assert 1 <= g["week"] <= s["reg_season_weeks"], g["game_id"]
            for t in teams:
                w, lo = record.get(t, (0, 0))
                record[t] = (w + (g["winner"] == t), lo + (g["winner"] != t))
        assert record == {r["franchise_id"]: (r["wins"], r["losses"]) for r in s["standings"]}, year
    # Playoff rows: one per non-exhibition matchup, totals = the legs' finals, a winner from the two teams.
    for year in files["index.json"]["playoff_seasons"]:
        p = files[f"playoffs/{year}.json"]
        games = {g["game_id"]: g for g in p["games"]}
        for m in p["matchups"]:
            legs = [games[i] for i in m["game_ids"]]
            if any(g["exhibition"] for g in legs):
                continue
            assert m["winner"] in {m["away"], m["home"]}, (year, m["game_ids"])
            assert m["away_total"] == sum(g["away"]["final"] for g in legs), (year, m["game_ids"])
            assert m["home_total"] == sum(g["home"]["final"] for g in legs), (year, m["game_ids"])
            assert m["weeks"] == [g["week"] for g in legs], (year, m["game_ids"])


def test_player_queries_contract(files):
    """playerqueries.js: every start names a known player (or none, an empty slot), its side's team, and a game that
    exists: a schedule game for the regular season, a playoffs game (one week, one leg) for the postseason."""
    idx = files["index.json"]
    known = {p["player_id"] for p in files["players/index.json"]}
    reg = {(y, g["game_id"]): g for y in idx["seasons"] for g in files[f"seasons/{y}.json"]["schedule"]}
    post = {(y, g["game_id"]): g for y in idx["playoff_seasons"] for g in files[f"playoffs/{y}.json"]["games"]}
    for year in idx["seasons"]:
        for st in files[f"starts/{year}.json"]:
            assert st["player_id"] is None or st["player_id"] in known, st
            assert st["side"] in {"home", "away"} and isinstance(st["points"], (int, float)), st
            if st["kind"] == "reg":
                g = reg[(year, st["game_id"])]
                assert g[f"{st['side']}_franchise"] == st["team"] and g["week"] == st["week"], st
            else:
                g = post[(year, st["game_id"])]
                assert g[st["side"]]["side"] == st["team"] and g["week"] == st["week"], st


def test_playoffs_contract(files):
    """playoffs.js: every listed playoff season has a file; each matchup's games exist and belong to it; every type
    code has a title; the winner is one of the two sides (or null only for an exhibition tie); seeds on real games."""
    js = (SITE / "js" / "playoffs.js").read_text(encoding="utf-8")
    titled = {int(c) for c in re.findall(r"(\d+): \"", js.split("const TITLE")[1].split("};")[0])}
    seasons = files["index.json"]["playoff_seasons"]
    assert seasons == sorted(int(k[9:13]) for k in files if k.startswith("playoffs/"))
    for year in seasons:
        p = files[f"playoffs/{year}.json"]
        games = {g["game_id"]: g for g in p["games"]}
        assert {gid for m in p["matchups"] for gid in m["game_ids"]} == set(games), year
        for m in p["matchups"]:
            assert m["type_code"] in titled, (year, m["type_code"])
            legs = [games[i] for i in m["game_ids"]]
            assert all(g["type_code"] == m["type_code"] and g["away"]["side"] == m["away"] for g in legs), year
            assert m["away_total"] == sum(g["away"]["final"] for g in legs), year
            if m["winner"] is None:
                assert legs[0]["exhibition"] and m["away_total"] == m["home_total"], year
            else:
                assert m["winner"] in (m["away"], m["home"]), year


def test_player_table_contract(files):
    """players.js: every row has an all-time stat row; franchise and season keys are ones the filters offer; every
    position is one the POS filter lists; rows arrive in all-time rank order."""
    idx = files["index.json"]
    codes = {f["franchise_id"] for f in idx["franchises"]}
    years = {str(y) for y in idx["seasons"]}
    stat = {"points", "starts", "avg", "rank", "pos_rank"}
    for scope in ("reg", "post", "championship"):
        rows = files[f"player_stats/{scope}.json"]
        assert rows, scope
        assert [r["all"]["rank"] for r in rows] == sorted(r["all"]["rank"] for r in rows), scope
        for r in rows:
            assert r["position"] in {"QB", "RB", "WR", "TE", "DST", "K"}, r["player_id"]
            assert set(r["all"]) >= stat and set(r["franchises"]) <= codes and set(r["seasons"]) <= years
            assert all(set(v) >= stat for v in [*r["franchises"].values(), *r["seasons"].values()])


def test_cache_busting(tmp_path):
    """build.bust_cache stamps every local CSS/JS reference (pages and module imports) with the same version, and the
    stamped files still resolve."""
    out = tmp_path / "dist"
    shutil.copytree(SITE, out, ignore=shutil.ignore_patterns("assets"))
    version = build.bust_cache(out)
    assert re.fullmatch(r"[0-9a-f]{10}", version)
    refs = 0
    for path in [*out.glob("*.html"), *out.glob("js/*.js")]:
        text = path.read_text(encoding="utf-8")
        for ref in re.findall(r'(?:href|src)="((?:css|js)/[^"]+)"|from "(\./[^"]+)"', text):
            url = ref[0] or ref[1]
            assert url.endswith(f"?v={version}"), (path.name, url)
            base = (out if ref[0] else path.parent) / url.split("?")[0]
            assert base.is_file(), (path.name, url)
            refs += 1
    assert refs >= len(PAGES) * 2


def test_player_profile_contract(files):
    """player.js: every player file has a regular-season record that matches its `won` flags, and every start's
    `won` is 0/1 (null only for an exhibition tie); personal bests point at regular-season starts in the file."""
    for card in files["players/index.json"]:
        p = files[f"players/{card['player_id']}.json"]
        reg = [s for s in p["starts"] if s["kind"] == "reg"]
        assert all(s["won"] in (0, 1) for s in reg), card["player_id"]
        assert all(s["won"] in (0, 1, None) for s in p["starts"]), card["player_id"]
        assert p["record"] == {"wins": sum(s["won"] for s in reg), "losses": len(reg) - sum(s["won"] for s in reg)}
        if p["bests"]:
            games = {s["game_id"] for s in reg}
            assert {p["bests"][k]["game_id"] for k in ("high", "low", "first")} <= games, card["player_id"]


def test_player_record_matches_legacy(files):
    """W/L record (his team's results in his regular-season starts) vs the legacy player Stats tabs, through 2024.
    Justin Tucker's legacy 80-67 predates the bs11016 -> game 612 start correction (decisions §6); Mahomes' legacy
    sheet only kept his 2024 starts (test_player_stats)."""
    import csv

    from ingest.common import RAW, slug

    for name, expect in (("Aaron Rodgers", None), ("Carson Steele", None), ("Patriots DST", None),
                         ("Justin Tucker", (81, 67))):  # fmt: skip
        with (RAW / "drive" / "players-sample" / f"DATA_{name} - Stats.csv").open(encoding="utf-8-sig") as fh:
            kv = {r[0]: r[1] for r in csv.reader(fh) if len(r) >= 2}
        reg = [s for s in files[f"players/{slug(name)}.json"]["starts"] if s["kind"] == "reg" and s["season"] <= 2024]
        got = (sum(s["won"] for s in reg), len(reg) - sum(s["won"] for s in reg))
        assert got == (expect or (int(kv["wins"]), int(kv["losses"]))), name


def test_team_contract(files):
    """team.js: every franchise file has the fields the page reads; players arrive in rank order; season keys are real
    seasons; every owner in a tenure exists in owners.json."""
    owners = {o["owner_id"] for o in files["owners.json"]}
    years = {str(y) for y in files["index.json"]["seasons"]}
    for f in files["index.json"]["franchises"]:
        t = files[f"teams/{f['franchise_id']}.json"]
        assert {"name", "logo", "stadium", "location", "first_season", "seasons", "owners", "players"} <= set(t)
        assert {"wins", "losses", "pf_raw", "pa_raw", "budget", "championships", "division_titles"} <= set(t["totals"])
        assert [p["all"]["rank"] for p in t["players"]] == sorted(p["all"]["rank"] for p in t["players"])
        assert all(set(p["seasons"]) <= years for p in t["players"])
        assert {o["owner_id"] for o in t["owners"]} <= owners


def test_transactions_contract(files):
    """transactions.js: every listed season has a file; each team's budget starts at its balance after the January 1
    rows, ends at start + the year's other rows, and the newest year's end equals the team page's budget; draft and
    trade rows name only known players; points are keyed by that year's teams."""
    idx = files["index.json"]
    people = {p["player_id"] for p in files["players/index.json"]}
    assert idx["transaction_seasons"] == sorted(int(k[13:17]) for k in files if k.startswith("transactions/"))
    for year in idx["transaction_seasons"]:
        t = files[f"transactions/{year}.json"]
        codes = {x["franchise_id"] for x in t["teams"]}
        assert set(t["budgets"]) == codes and set(t["points"]) <= codes, year
        for code, b in t["budgets"].items():
            moved = 0
            for r in t["transactions"]:
                if r["week"] < 0:
                    continue
                net = (r["party_b_cash"] or 0) - (r["party_a_cash"] or 0)
                moved += net if r["party_a"] == code else -net if r["party_b"] == code else 0
            assert b["end"] == b["start"] + moved, (year, code)
        for r in t["transactions"]:
            assert set(r["party_a_players"]) | set(r["party_b_players"]) <= people, r["transaction_id"]
    last = files[f"transactions/{idx['transaction_seasons'][-1]}.json"]["budgets"]
    for code, b in last.items():
        assert b["end"] == files[f"teams/{code}.json"]["totals"]["budget"], code


def test_overview_contract(files):
    """overview.js: every season has an overview file; top scorers are player-team pairs in points order through rank
    20; every player award nominee (MVP, Baker, Cutler, Rookie) has an entry; every OOTY winner owns a team that
    season."""
    awards = files["awards.json"]
    for year in files["index.json"]["seasons"]:
        o = files[f"overview/{year}.json"]
        top = o["top_scorers"]
        assert [r["points"] for r in top] == sorted((r["points"] for r in top), reverse=True), year
        assert all(1 <= r["rank"] <= 20 and r["player_id"] in o["players"] for r in top), year
        assert all(r["team"] in o["players"][r["player_id"]]["teams"] for r in top), year
        teams = files[f"seasons/{year}.json"]["teams"]
        for a in (a for a in awards if a["season"] == year):
            if a["award"] in ("MVP", "BAKER", "CUTLER", "ROOKIE"):
                named = {n["player_id"] for n in a["nominees"] if n["player_id"]}
                assert named <= set(o["players"]), (year, a["award"])
            if a["award"] == "OOTY":
                won = {n["owner_id"] for n in a["nominees"] if n["nominee"] in a["winners"]}
                assert all(any(w in t["owner_ids"] for t in teams) for w in won), year


# Every page of the old Google Site (www.leagueofbrothers.com navigation, read 2026-12-16), for the Phase 6 redirects.
LEGACY_PATHS = [
    "league-of-brothers-home", "overview", "DraftTrade-Log", "standings", "scoreboard", "playoffs",
    "teams/aarons-499", "teams/christian-coalition", "teams/dirt-burrow-armadillos", "teams/lodge-moose",
    "teams/mactown-barn-raisers", "teams/ninja-hippos", "teams/raging-marshalls", "teams/usa-brother-beaters",
    "players/regular-season-stats", "players/profiles", "beatermetrics/queries", "beatermetrics/player-queries",
    "awards/mvp", "awards/owner-of-the-year", "awards/hall-of-fame", "media-hq/the-gridiron-report-archives",
    "media-hq/league-constitution", "media-hq/the-gridiron-retort", "admin",
]  # fmt: skip


def test_legacy_redirects():
    """site/404.html: every old page lands somewhere real. Pages serves `standings.html` for /standings, so a path
    whose lowercase name is a page needs no entry."""
    text = (SITE / "404.html").read_text(encoding="utf-8")
    legacy = json.loads(re.search(r'<script type="application/json" id="legacy-map">(.*?)</script>', text, re.S)[1])
    codes = {r["franchise_id"] for r in read_table(DATA / "franchises.csv")}
    for path, target in legacy.items():
        assert path == path.lower(), path
        page, _, query = target.partition("?")
        assert (SITE / page).is_file(), target
        if query.startswith("team="):
            assert query[5:] in codes, target
    for path in LEGACY_PATHS:
        assert path.lower() in legacy or (SITE / f"{path}.html").is_file(), path
