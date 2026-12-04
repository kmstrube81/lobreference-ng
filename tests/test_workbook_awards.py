"""Award-panel parser: proven on 2023 against Drive DATA_Awards, then 2024–2025 imported (Phase 2c)."""

from __future__ import annotations

from collections import Counter

import pytest

from ingest import workbook_awards as wa
from ingest.common import DATA, RAW, read_table


@pytest.fixture(scope="module")
def panels():
    return wa.Panels(read_table(DATA / "players.csv"), read_table(DATA / "owners.csv"),
                     _tenure(read_table(DATA / "owner_tenure.csv")))  # fmt: skip


def _tenure(rows):
    def num(v):
        return int(v) if v else None

    return [{**t, **{k: num(t[k]) for k in ("start_season", "start_week", "end_season", "end_week")}} for t in rows]


@pytest.fixture(scope="module")
def drive_2023():
    return [v for v in read_table(DATA / "award_votes.csv") if v["season"] == "2023"]


@pytest.fixture(scope="module")
def first_names(panels):
    return panels.first_names((2023, 2024, 2025))


@pytest.mark.parametrize(("award", "key"), [("MVP", "player_id"), ("OOTY", "owner_id")])
def test_2023_ranked_panels_match_drive_vote_for_vote(panels, drive_2023, first_names, award, key):
    got = panels.ranked(2023, award, panels.titles(2023)[award], first_names)
    want = [v for v in drive_2023 if v["award"] == award]
    assert [(v[key], v["vote_value"]) for v in got] == [(v[key], int(v["vote_value"])) for v in want]


def test_2023_ooty_nominee_is_the_owner_display_name(panels, first_names):
    got = panels.ranked(2023, "OOTY", panels.titles(2023)["OOTY"], first_names)
    assert {v["nominee"] for v in got} == {"Mr. Moose", "Mr. Marshalls", "Mr. 499", "Mr. Raisers", "Mr. Armadillos"}


def test_2023_hall_of_fame_yes_votes_match_drive(panels, drive_2023):
    t = panels.titles(2023)
    got = Counter(v["player_id"] for v in panels.hall_of_fame(2023, t["HOF"], t["BAKER"]))
    want = Counter(v["player_id"] for v in drive_2023 if v["award"] == "HOF" and v["vote_value"] == "1")
    assert got == want == {"rob-gronkowski": 8, "todd-gurley-ii": 7, "andrew-luck": 3}


def test_2023_cutler_blurb_matches_drive(panels, drive_2023):
    got = panels.cutler(2023)[0]["blurb"]
    want = next(v["blurb"] for v in drive_2023 if v["award"] == "CUTLER")
    assert " ".join(want.split()).startswith(got[:200])


def test_2023_free_form_baker_stops_instead_of_guessing(panels):
    with pytest.raises(wa.AwardPanelError, match="Bengals"):
        panels.single(2023, "BAKER", panels.titles(2023)["BAKER"])


def _votes(season: int, award: str) -> list[dict]:
    return [v for v in read_table(DATA / "award_votes.csv") if v["season"] == str(season) and v["award"] == award]


def _totals(season: int, award: str, key: str) -> dict[str, float]:
    out: Counter = Counter()
    for v in _votes(season, award):
        out[v[key]] += float(v["vote_value"])
    return dict(out)


def test_2024_mvp_totals_with_half_votes():
    assert _totals(2024, "MVP", "player_id") == {"ja-marr-chase": 26, "saquon-barkley": 24, "josh-allen": 4.5,
                                                 "lamar-jackson": 3.5, "derrick-henry": 11.5, "jahmyr-gibbs": 1,
                                                 "ka-imi-fairbairn": 0.5}  # fmt: skip


def test_2025_award_results():
    assert _totals(2025, "OOTY", "owner_id")["mr-marshalls"] == 35
    assert _totals(2025, "MVP", "player_id")["christian-mccaffrey"] == 18
    # Stephen Gostkowski's 5 (already inducted 2022) are dropped by data/corrections.yaml (Kasey 2026-12-04)
    assert _totals(2025, "HOF", "player_id") == {"julio-jones": 6, "jimmy-graham": 5}
    assert [v["player_id"] for v in _votes(2025, "ROOKIE")] == ["ashton-jeanty"]
    assert [v["player_id"] for v in _votes(2025, "BAKER")] == ["marvin-harrison-jr"]
    cutler = _votes(2025, "CUTLER")[0]
    assert cutler["nominee"] == "Jaguars - Trevor Lawrence, QB" and "110-110" in cutler["blurb"]


def test_hof_line_reader():
    m = [wa.HOF_LINE_RE.match(s).groupdict() for s in ("Le'Veon Bell - 5 votes", "Cam Newton 4 votes", "Jimmy Graham")]
    assert m == [
        {"name": "Le'Veon Bell", "n": "5"},
        {"name": "Cam Newton", "n": "4"},
        {"name": "Jimmy Graham", "n": None},
    ]


def test_drive_has_no_votes_after_2023():
    years = {r["award year"] for r in read_table(RAW / "drive" / "indexes" / "DATA_Awards - Sheet1.csv")}
    assert max(years) == "2023"  # 2024+ come from the workbook panels; revisit if Drive gains them
