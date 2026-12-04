"""ingest/aliases.py: label/name matching rules and regeneration of the committed aliases."""

import pytest

from ingest import aliases
from ingest.common import DATA, read_table


@pytest.mark.parametrize(
    ("label", "section", "full_name"),
    [
        ("J. Hurts", "QUARTERBACK", "Jalen Hurts"),
        ("Ju. Jones", "WIDE RECEIVER", "Julio Jones"),
        ("A.J. Green", "WIDE RECEIVER", "A.J. Green"),
        ("D.Hopkins", "WIDE RECEIVER", "DeAndre Hopkins"),
        ("D, Walker", "RUNNING BACK", "D'Onta Walker"),
        ("DJ Moore", "WIDE RECEIVER", "DJ Moore"),
        ("A. St. Brown", "WIDE RECEIVER", "Amon-Ra St. Brown"),
        ("O. Beckham, Jr.", "WIDE RECEIVER", "Odell Beckham Jr."),
        ("W. Fuller V", "WIDE RECEIVER", "Will Fuller V"),
        ("Ty' Williams", "RUNNING BACK", "Ty'Son Williams"),
        ("D'Ern. Johnson", "RUNNING BACK", "D'Ernest Johnson"),
        ("Darrell Henderson", "RUNNING BACK", "Darrell Henderson Jr."),
        ("J. Romo", "KICKER", "John Parker Romo"),
        ("Seahawks", "DEF/SP", "Seahawks DST"),
        ("Washington", "DEF/SP", "Commanders DST"),
        ("Redskins", "DEF/SP", "Commanders DST"),
    ],
)
def test_name_compatible(label, section, full_name):
    assert aliases.name_compatible(label, section, full_name)


@pytest.mark.parametrize(
    ("label", "section", "full_name"),
    [
        ("A. Brown", "WIDE RECEIVER", "Calvin Ridley"),
        ("Ju. Jones", "WIDE RECEIVER", "James Jones"),  # "ju" isn't a prefix of "james"
        ("M. Prater", "KICKER", "Matt Bryant"),
        ("Broncos", "DEF/SP", "Ravens DST"),
        ("J. Singletary", "RUNNING BACK", "Devin Singletary"),  # initial differs: left for Kasey
    ],
)
def test_not_name_compatible(label, section, full_name):
    assert not aliases.name_compatible(label, section, full_name)


def test_close_spelling_needs_same_initial_and_at_most_two_edits():
    assert aliases.close_spelling("A. Jeffrey", "WIDE RECEIVER", "Alshon Jeffery")
    assert aliases.close_spelling("G. Zeurlein", "KICKER", "Greg Zuerlein")
    assert aliases.close_spelling("Buccanneers", "DEF/SP", "Buccaneers DST")
    assert not aliases.close_spelling("J. Singletary", "RUNNING BACK", "Devin Singletary")
    assert not aliases.close_spelling("A. Johnson", "WIDE RECEIVER", "Andre Jackson")  # 3+ edits


def test_committed_workbook_aliases_match_a_fresh_run():
    _, rows = aliases.run()
    fresh = {(r["alias"], r["season"], r["franchise_id"], r["player_id"]) for r in rows if r["source"] == "workbook"}
    committed = {
        (r["alias"], int(r["season"]), r["franchise_id"], r["player_id"])
        for r in read_table(DATA / "player_aliases.csv")
        if r["source"] == "workbook"
    }
    assert fresh == committed, "data/player_aliases.csv is stale: run python -m ingest.aliases"
