"""ingest/validate.py: a tiny valid dataset passes; each rule catches its own violation."""

from __future__ import annotations

import copy
import csv
from pathlib import Path

import pytest

from ingest import validate as v
from ingest.schema import SLOTS, TABLES

POS = {"QB": "QB", "RB": "RB", "WR": "WR", "WRTE": "TE", "TE": "TE", "FLEX1": "RB", "FLEX2": "WR", "DST": "DST",
       "K": "K"}  # fmt: skip


def _players(prefix: str) -> list[list]:
    return [[f"{prefix}-{s.lower()}", f"{prefix} {s}", POS[s], None, "drive"] for s in SLOTS]


def _starts(game_id: int, pts_away: int, pts_home: int) -> list[list]:
    """9 away starts worth pts_away in total (all on QB) and 9 home starts worth pts_home."""
    rows = []
    for side, prefix, total in (("away", "b", pts_away), ("home", "a", pts_home)):
        for s in SLOTS:
            rows.append([game_id, side, s, f"{prefix}-{s.lower()}", total if s == "QB" else 0, ""])
    rows.sort(key=lambda r: (r[0], r[1], r[2]))  # primary-key order: slot sorts as text
    return rows


def valid() -> dict[str, list[list]]:
    """2021: franchises A (home) and B play one regular-season week; A wins 100-90 (+3 bonus) → Wild Card wk 2."""
    starts = _starts(1, 90, 97)  # home 97 + bonus 3 = 100
    pstarts = _starts(1, 80, 82)  # Wild Card: delta wins 1 → HFA 8 → home 90
    return {
        "seasons": [[2021, 1, 2, 3, "East", "West", "drive"]],
        "franchises": [["A", "Alpha", 1, "", "", 2011], ["B", "Beta", 2, "", "", 2011]],
        "franchise_seasons": [[2021, "A", "Alpha", "a"], [2021, "B", "Beta", "b"]],
        "owners": [["mr-a", "Mr. A"], ["mr-b", "Mr. B"]],
        "owner_tenure": [["mr-a", "A", 2011, 1, "", ""], ["mr-b", "B", 2011, 1, 2020, 14]],
        "players": sorted(_players("a") + _players("b")),
        "player_aliases": [["A. Q", 2021, "A", "a-qb", "workbook", ""]],
        "games": [[1, 2021, 1, "B", "A", 3, 90, 100, "drive"]],
        "starts": starts,
        "playoff_games": [[1, 2021, 2, 2, "B", "A", 2, 1, 8, 80, 90, "drive"]],
        "playoff_starts": pstarts,
        "transactions": [
            [1, 2021, -1, "A", "", "", "", "Bank", "", 500, ""],
            [2, 2021, 3, "A", "a-qb", "", "2022 A", "B", "b-qb", "", ""],
        ],  # fmt: skip
        "award_votes": [[1, "MVP", 2021, "A QB", "a-qb", "", 5, ""], [2, "OOTY", 2021, "Mr. A", "", "mr-a", 5, ""]],
        "images": [["team", "A", "assets/img/teams/a.png", "x"], ["ui", "placeholder", "assets/img/ui/p.png", "y"]],
    }


def run(
    tmp_path: Path,
    tables: dict[str, list[list]],
    needs_alias: list[dict] | None = None,
    corrections: str = "",
    known: str = "",
):
    data, site, reports = tmp_path / "data", tmp_path / "site", tmp_path / "reports"
    for d in (data, site / "assets/img/teams", site / "assets/img/ui", reports):
        d.mkdir(parents=True, exist_ok=True)
    (site / "assets/img/teams/a.png").write_bytes(b"x")
    (site / "assets/img/ui/p.png").write_bytes(b"x")
    for name, rows in tables.items():
        with (data / f"{name}.csv").open("w", encoding="utf-8", newline="") as fh:
            w = csv.writer(fh, lineterminator="\n")
            w.writerow(TABLES[name].columns)
            w.writerows(rows)
    if known:
        (data / "known_issues.yaml").write_text(known, encoding="utf-8")
    if corrections:
        (data / "corrections.yaml").write_text(corrections, encoding="utf-8")
    if needs_alias:
        with (reports / "needs_alias.csv").open("w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=list(needs_alias[0]), lineterminator="\n")
            w.writeheader()
            w.writerows(needs_alias)
    rep, _ = v.validate(data, site, reports)
    return rep


def rules(rep) -> set[str]:
    return set(rep.errors)


def test_empty_dataset_passes(tmp_path):
    assert run(tmp_path, {}).n_errors == 0


def test_valid_dataset_passes(tmp_path):
    rep = run(tmp_path, valid())
    assert rep.n_errors == 0, dict(rep.errors)
    assert not rep.warnings


def mutate(path: str, value):
    """path = 'table.row.col' → copy of valid() with that cell replaced."""
    table, row, col = path.split(".")
    t = copy.deepcopy(valid())
    t[table][int(row)][TABLES[table].columns.index(col)] = value
    return t


@pytest.mark.parametrize(
    ("change", "rule"),
    [
        (mutate("games.0.week", "x"), "S2"),  # not an int
        (mutate("players.0.position", "LB"), "S3"),  # enum
        (mutate("games.0.home_franchise", "Z"), "S6"),  # FK
        (mutate("starts.0.player_id", "nobody"), "S6"),
        (mutate("transactions.1.party_a_players", "a-qb | ghost"), "S6"),  # list FK
        (mutate("games.0.home_final", 99), "R2"),  # final != Σ starts + bonus
        (mutate("playoff_games.0.away_final", 81), "R2"),
        (mutate("games.0.week", 2), "R3"),  # outside 1..reg_season_weeks
        (mutate("starts.0.slot", "K"), "S4"),  # duplicate PK (game, side, slot)
        (mutate("seasons.0.num_teams", 4), "L2"),
        (mutate("franchise_seasons.0.division", ""), "L2"),
        (mutate("playoff_games.0.away_side", "BONE"), "L3"),  # non-exhibition must be a franchise
        (mutate("playoff_games.0.week", 1), "L4"),  # inside regular season
        (mutate("playoff_games.0.home_seed", 3), "L5"),  # higher seed must be home
        (mutate("playoff_games.0.hfa_adjustment", 47), "L5"),  # formula from 2021 (and totals break: R2)
        (mutate("owner_tenure.1.end_week", ""), "L6"),
        (mutate("award_votes.1.owner_id", ""), "L7"),
        (mutate("transactions.1.party_a_picks", "next year"), "L8"),
        (mutate("images.0.path", "assets/img/teams/missing.png"), "L9"),
    ],
)
def test_each_rule_catches_its_violation(tmp_path, change, rule):
    assert rule in rules(run(tmp_path, change))


def test_espn_id_is_unique_but_may_be_blank_on_many_rows(tmp_path):
    t = valid()  # every fixture player has a blank espn_id: not a duplicate
    assert "S4" not in rules(run(tmp_path, t))
    col = TABLES["players"].columns.index("espn_id")
    t["players"][0][col] = t["players"][1][col] = 4241372
    assert "S4" in rules(run(tmp_path, t))


def test_missing_start_breaks_lineup(tmp_path):
    t = valid()
    t["starts"] = t["starts"][1:]
    assert "R5" in rules(run(tmp_path, t))


def test_franchise_without_game_in_played_week(tmp_path):
    t = valid()
    t["franchises"].append(["C", "Gamma", 3, "", "", 2021])
    t["franchise_seasons"].append([2021, "C", "Gamma", "a"])
    t["seasons"][0][2] = 3
    assert "R3" in rules(run(tmp_path, t))


def test_home_team_wins_ties_for_hfa_formula(tmp_path):
    # Regular-season game tied 100-100 → home A still gets the win, so delta stays 1 and HFA stays 8.
    t = valid()
    t["starts"] = _starts(1, 100, 97)
    t["games"][0][6] = 100
    assert run(tmp_path, t).n_errors == 0


def test_pre_2021_hfa_is_not_checked(tmp_path):
    t = mutate("playoff_games.0.hfa_adjustment", 47)
    for table in ("seasons", "franchise_seasons", "games", "playoff_games"):
        for row in t[table]:
            row[TABLES[table].columns.index("season")] = 2020
    t["playoff_starts"] = _starts(1, 80, 43)  # 43 + 47 = 90 keeps R2 clean
    t["award_votes"] = []
    t["transactions"] = []
    assert run(tmp_path, t).n_errors == 0


def test_unsorted_rows_fail(tmp_path):
    t = valid()
    t["players"].reverse()
    assert "S5" in rules(run(tmp_path, t))


def test_wrong_header_fails(tmp_path, monkeypatch):
    data = tmp_path / "data"
    data.mkdir()
    (data / "games.csv").write_text("game_id,season\n1,2021\n", encoding="utf-8")
    rep, _ = v.validate(data, tmp_path, tmp_path)
    assert "S1" in rules(rep)


def test_needs_alias_report_fails(tmp_path):
    rep = run(tmp_path, {}, needs_alias=[{"name": "A. Brown", "season": "2019", "franchise": "NH"}])
    assert "R6" in rules(rep)


def test_home_bonus_exception_is_a_warning_not_error(tmp_path):
    t = valid()
    t["games"][0][5] = 5  # bonus 5 instead of season's 3
    t["games"][0][7] = 102  # keep R2 consistent: 97 + 5
    rep = run(tmp_path, t)
    assert rep.n_errors == 0 and "L1" in rep.warnings


def test_cli_on_repo_data_passes():
    assert v.main([]) == 0


def _qb_is_a_wr() -> dict[str, list[list]]:
    t = valid()
    for row in t["players"]:
        if row[0] == "a-qb":
            row[2] = "WR"  # main position WR, but he starts in the QB slot in 2021 (like Terrelle Pryor in 2013)
    return t


EXCEPTION = """
- type: position_exception
  player_id: a-qb
  season: {season}
  position: QB
  reason: started at QB that season
  source: test fixture
"""


def test_ineligible_start_fails(tmp_path):
    assert "L10" in rules(run(tmp_path, _qb_is_a_wr()))


def test_position_exception_allows_it(tmp_path):
    rep = run(tmp_path, _qb_is_a_wr(), corrections=EXCEPTION.format(season=2021))
    assert rep.n_errors == 0, dict(rep.errors)


def test_position_exception_is_season_specific(tmp_path):
    assert "L10" in rules(run(tmp_path, _qb_is_a_wr(), corrections=EXCEPTION.format(season=2020)))


def test_flex_and_wrte_accept_listed_positions(tmp_path):
    t = valid()  # fixture: WRTE holds a TE, FLEX1 an RB, FLEX2 a WR
    assert run(tmp_path, t).n_errors == 0


BAD_CORRECTIONS = [
    """
- type: position_exception
  player_id: a-qb
  season: 2021
  position: QB
""",  # no reason/source
    """
- type: position_exception
  player_id: ghost
  season: 2021
  position: QB
  reason: r
  source: s
""",  # unknown player
    """
- type: position_exception
  player_id: a-qb
  season: 2021
  position: LB
  reason: r
  source: s
""",  # not a position
    "type: not-a-list",  # top level must be a list
    "- [unclosed",  # not valid YAML
]


@pytest.mark.parametrize("bad", BAD_CORRECTIONS)
def test_malformed_corrections_fail(tmp_path, bad):
    assert "C1" in rules(run(tmp_path, valid(), corrections=bad))


KNOWN_GAME_1 = """
- rule: R2
  match: "regular game 1 ("
  reason: test
"""


def test_known_issue_downgrades_listed_error_to_warning(tmp_path):
    rep = run(tmp_path, mutate("games.0.home_final", 99), known=KNOWN_GAME_1)
    assert rep.n_errors == 0 and "known R2" in rep.warnings


def test_known_issue_does_not_hide_other_errors(tmp_path):
    t = mutate("games.0.home_final", 99)
    t["players"][0][2] = "LB"  # unrelated error (S3, plus S6 for that player's starts) must stay an error
    found = rules(run(tmp_path, t, known=KNOWN_GAME_1))
    assert "S3" in found and "R2" not in found


def test_stale_known_issue_fails(tmp_path):
    assert "K1" in rules(run(tmp_path, valid(), known=KNOWN_GAME_1))


def test_malformed_known_issue_fails(tmp_path):
    no_reason = "- rule: R2\n  match: x\n"
    assert "K0" in rules(run(tmp_path, valid(), known=no_reason))


def test_hfa_floor_gives_5_when_home_has_fewer_wins(tmp_path):
    # Swap who won the regular-season game: away B wins, so home A has 1 fewer win -> floor -> HFA 5.
    t = valid()
    t["starts"] = _starts(1, 120, 97)
    t["games"][0][6] = 120
    t["playoff_games"][0][8] = 5
    t["playoff_starts"] = _starts(1, 80, 85)  # 85 + 5 = 90
    assert run(tmp_path, t).n_errors == 0


def test_hfa_below_floor_fails(tmp_path):
    t = valid()
    t["starts"] = _starts(1, 120, 97)
    t["games"][0][6] = 120
    t["playoff_games"][0][8] = 2  # 5 + 3x(-1) without the floor
    t["playoff_starts"] = _starts(1, 80, 88)
    assert "L5" in rules(run(tmp_path, t))


def test_seed_must_not_change_between_playoff_games(tmp_path):
    t = valid()
    t["playoff_games"].append([2, 2021, 3, 1, "B", "A", 2, 3, 0, 0, 0, "drive"])  # A was #1, now #3
    t["playoff_starts"] += _starts(2, 0, 0)
    assert "L11" in rules(run(tmp_path, t))


def test_unknown_correction_type_fails(tmp_path):
    bad = "- type: rename_everything\n  reason: r\n  source: s\n"
    assert "C1" in rules(run(tmp_path, valid(), corrections=bad))
