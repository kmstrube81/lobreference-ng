"""ingest/players.py: one players table from Player_Index + saved ESPN starters; identity is never guessed."""

import json
from pathlib import Path

import pytest

from ingest import players
from ingest.common import DATA, read_table


@pytest.fixture(scope="module")
def table():
    return {p["player_id"]: p for p in read_table(DATA / "players.csv")}


def test_newcomers_come_from_espn(table):
    espn = {pid for pid, p in table.items() if p["source"] == "espn"}
    assert {"ashton-jeanty", "jaxson-dart", "cam-little", "michael-penix-jr", "emari-demercado"} <= espn  # 2025
    assert {"jeremiyah-love", "carnell-tate", "bryce-young"} <= espn  # 2026
    assert all(table[pid]["espn_id"] for pid in espn)


@pytest.mark.parametrize(("pid", "name"), [("deebo-samuel", "Deebo Samuel Sr."), ("chigoziem-okonkwo", "Chig Okonkwo")])
def test_2026_links(table, pid, name):
    assert (table[pid]["full_name"], table[pid]["source"]) == (name, "drive")


@pytest.mark.parametrize(
    ("pid", "name"),
    [("aaron-jones", "Aaron Jones Sr."), ("james-cook", "James Cook III"), ("kyle-pitts", "Kyle Pitts Sr."),
     ("matt-stafford", "Matthew Stafford"), ("marquise-brown", "Hollywood Brown"), ("eddie-pineiro", "Eddy Pineiro")],
)  # fmt: skip
def test_linked_players_keep_their_id_and_take_espns_name(table, pid, name):
    assert (table[pid]["full_name"], table[pid]["source"]) == (name, "drive")
    assert int(table[pid]["espn_id"]) in players.load_links()[0]


def test_exact_name_match_links_without_renaming(table):
    assert table["buccaneers-dst"]["full_name"] == "Buccaneers DST"  # ESPN "Buccaneers D/ST"
    assert table["buccaneers-dst"]["espn_id"]


def _week(tmp_path, name: str, pos: int, eid: int = 99):
    entry = {"lineupSlotId": 17, "playerPoolEntry": {"appliedStatTotal": 1.0,
             "player": {"id": eid, "fullName": name, "defaultPositionId": pos}}}  # fmt: skip
    side = {"teamId": 1, "rosterForCurrentScoringPeriod": {"entries": [entry]}}
    data = {"id": 959021, "seasonId": 2030, "schedule": [{"id": 1, "matchupPeriodId": 1, "away": side,
            "home": {**side, "teamId": 2}}]}  # fmt: skip
    (tmp_path / "2030").mkdir()
    (tmp_path / "2030" / "week-01.json").write_text(json.dumps(data), encoding="utf-8")
    return tmp_path


DRIVE = [{"player_id": "eddie-pineiro", "full_name": "Eddie Pineiro", "position": "K"}]


def test_possible_variant_stops_the_build(tmp_path):
    with pytest.raises(players.PlayerIdentityError, match=r"may be \['eddie-pineiro'\]"):
        players.build(DRIVE, _week(tmp_path, "Eddy Pineiro", 5))


def test_distinct_player_is_added_with_espn_source(tmp_path):
    rows = players.build(DRIVE, _week(tmp_path, "Brandon McManus", 5))
    assert rows[-1] == {"player_id": "brandon-mcmanus", "full_name": "Brandon McManus", "position": "K",
                        "espn_id": 99, "source": "espn"}  # fmt: skip


NO_LINKS = Path("no-such-file.yaml")


def _previous(tmp_path, *rows):
    path = tmp_path / "players.csv"
    path.write_text("player_id,full_name,position,espn_id,source\n" + "".join(f"{r}\n" for r in rows), encoding="utf-8")
    return path


def test_questions_travel_with_the_error(tmp_path):
    with pytest.raises(players.PlayerIdentityError) as e:
        players.build(DRIVE, _week(tmp_path, "Eddy Pineiro", 5), links=NO_LINKS)
    named = [{"player_id": "eddie-pineiro", "full_name": "Eddie Pineiro"}]
    assert e.value.questions == [{"espn_id": 99, "name": "Eddy Pineiro", "position": "K", "why": "may be",
                                  "candidates": named}]  # fmt: skip


def test_rename_keeps_an_earlier_link(tmp_path):
    """Kasey, 2026-12-16: ESPN renamed Anthony Richardson to "Anthony Richardson Sr." (week 14): same ESPN id, so the
    committed players.csv keeps him linked, under the Drive name."""
    drive = [{"player_id": "anthony-richardson", "full_name": "Anthony Richardson", "position": "QB"}]
    espn_dir = _week(tmp_path, "Anthony Richardson Sr.", 1, eid=4429084)
    with pytest.raises(players.PlayerIdentityError, match="may be"):
        players.build(drive, espn_dir, links=NO_LINKS)
    prev = _previous(tmp_path, "anthony-richardson,Anthony Richardson,QB,4429084,drive")
    rows = players.build(drive, espn_dir, links=NO_LINKS, previous=prev)
    assert rows == [{"player_id": "anthony-richardson", "full_name": "Anthony Richardson", "position": "QB",
                     "espn_id": 4429084, "source": "drive"}]  # fmt: skip


def test_rename_of_an_espn_player_keeps_his_id(tmp_path):
    prev = _previous(tmp_path, "brandon-mcmanus,Brandon McManus,K,99,espn")
    rows = players.build([], _week(tmp_path, "Brandon McManus Jr.", 5), links=NO_LINKS, previous=prev)
    assert [(r["player_id"], r["full_name"]) for r in rows] == [("brandon-mcmanus", "Brandon McManus Jr.")]


def test_links_file(tmp_path):
    links = tmp_path / "links.yaml"
    links.write_text("- {espn_id: 99, player_id: eddie-pineiro, espn_name: Eddy Pineiro, reason: r, source: s}\n")
    rows = players.build(DRIVE, _week(tmp_path, "Eddy Pineiro", 5), links=links)
    assert rows[0]["full_name"] == "Eddy Pineiro" and rows[0]["espn_id"] == 99  # ESPN's spelling
    links.write_text("- {espn_id: 99, player_id: distinct, espn_name: Eddy Pineiro, reason: r, source: s}\n")
    rows = players.build(DRIVE, espn_dir=tmp_path, links=links)
    assert rows[-1]["player_id"] == "eddy-pineiro" and rows[0]["espn_id"] is None
    links.write_text("- {espn_id: 99, player_id: eddie-pineiro}\n")
    with pytest.raises(players.PlayerIdentityError, match="needs a reason and a source"):
        players.load_links(links)
