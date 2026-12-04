"""Phase 4a: static checks on the front end (site/) and the data contract the standings page relies on.

The page itself was checked by rendering it in a headless browser (PR description); these tests keep the parts that can
break silently: missing files, bad module imports, JS syntax errors, and JSON fields the page reads.
"""

from __future__ import annotations

import re
import shutil
import subprocess
from pathlib import Path

import pytest

from build import build

SITE = Path(__file__).resolve().parents[1] / "site"
PAGES = sorted(SITE.glob("*.html"))
SCRIPTS = sorted((SITE / "js").glob("*.js"))


def _local_refs(text: str) -> list[str]:
    refs = re.findall(r'(?:href|src)="([^"#?]+)', text) + re.findall(r'url\("?\.\./([^")]+)', text)
    return [r for r in refs if not re.match(r"[a-z]+:|//", r)]


@pytest.mark.parametrize("page", PAGES, ids=lambda p: p.name)
def test_page_references_exist(page):
    for ref in _local_refs(page.read_text(encoding="utf-8")):
        if ref in ("./",):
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
