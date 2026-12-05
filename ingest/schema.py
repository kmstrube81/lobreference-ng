"""Machine-readable form of docs/schema.md: tables, columns, types, keys, foreign keys.

docs/schema.md is the contract Kasey reviews; tests/test_schema_doc.py fails if the column lists here and there
ever disagree. Change both together.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
CODE_RE = re.compile(r"^[A-Za-z0-9]+$")

SOURCES = frozenset({"drive", "workbook", "espn", "manual"})
POSITIONS = frozenset({"QB", "RB", "WR", "TE", "K", "DST"})
SLOTS = ("QB", "RB", "WR", "WRTE", "TE", "FLEX1", "FLEX2", "DST", "K")  # decisions §3: 9 starters
# decisions §3 (Kasey, 2026-12-02): positions each slot accepts. Exceptions: corrections.yaml position_exception.
SLOT_ELIGIBILITY = {
    "QB": frozenset({"QB"}),
    "RB": frozenset({"RB"}),
    "WR": frozenset({"WR"}),
    "WRTE": frozenset({"WR", "TE"}),
    "TE": frozenset({"TE"}),
    "FLEX1": frozenset({"RB", "WR", "TE"}),
    "FLEX2": frozenset({"RB", "WR", "TE"}),
    "DST": frozenset({"DST"}),
    "K": frozenset({"K"}),
}
SIDES = frozenset({"away", "home"})
EXHIBITION_IDS = frozenset({"BONE", "KNUCK", "ORIG", "EXP"})
LEDGER_PARTIES = frozenset({"Auction", "Keeper", "Rookie", "Bank", "Portal"})
PLAYOFF_TYPES = {0: "Pro Bowl", 1: "Championship", 2: "Wild Card", 3: "Third", 5: "Fifth", 6: "Consolation semi",
                 7: "Seventh", 8: "Futures Game"}  # fmt: skip
EXHIBITION_TYPES = frozenset({0, 8})
AWARDS = frozenset({"MVP", "OOTY", "HOF", "BAKER", "CUTLER", "ROOKIE"})
IMAGE_ENTITY_TYPES = frozenset({"team", "player", "ui"})


@dataclass(frozen=True)
class Col:
    name: str
    kind: str  # int | num | text | slug | code | enum | intenum | side_id | party | list
    nullable: bool = False
    values: frozenset = frozenset()  # for enum / intenum
    ref: tuple[str, str] | None = None  # (table, column) foreign key


@dataclass(frozen=True)
class Table:
    name: str
    cols: tuple[Col, ...]
    pk: tuple[str, ...]
    unique: tuple[tuple[str, ...], ...] = field(default_factory=tuple)

    @property
    def columns(self) -> list[str]:
        return [c.name for c in self.cols]


def _int(name, nullable=False, ref=None):
    return Col(name, "int", nullable, ref=ref)


def _text(name, nullable=False):
    return Col(name, "text", nullable)


def _enum(name, values, nullable=False):
    return Col(name, "enum", nullable, frozenset(values))


SEASON_REF = ("seasons", "season")
FRANCHISE_REF = ("franchises", "franchise_id")
PLAYER_REF = ("players", "player_id")
OWNER_REF = ("owners", "owner_id")


def _starts(name: str, game_table: str) -> Table:
    return Table(
        name,
        (
            _int("game_id", ref=(game_table, "game_id")),
            _enum("side", SIDES),
            _enum("slot", SLOTS),
            Col("player_id", "slug", nullable=True, ref=PLAYER_REF),  # blank = empty slot
            _int("points"),
            _text("source_ref", nullable=True),
        ),
        pk=("game_id", "side", "slot"),
    )


TABLES: dict[str, Table] = {
    t.name: t
    for t in (
        Table(
            "seasons",
            (
                _int("season"),
                _int("reg_season_weeks"),
                _int("num_teams"),
                _int("home_bonus"),
                _text("div_a_name", nullable=True),
                _text("div_b_name", nullable=True),
                _enum("source", SOURCES),
            ),
            pk=("season",),
        ),
        Table(
            "franchises",
            (
                Col("franchise_id", "code"),
                _text("name"),
                _int("espn_team_id", nullable=True),
                _text("location", nullable=True),
                _text("stadium", nullable=True),
                _int("first_season"),
            ),
            pk=("franchise_id",),
        ),
        Table(
            "franchise_seasons",
            (
                _int("season", ref=SEASON_REF),
                Col("franchise_id", "code", ref=FRANCHISE_REF),
                _text("team_name"),
                _enum("division", {"a", "b"}, nullable=True),
            ),
            pk=("season", "franchise_id"),
        ),
        Table("owners", (Col("owner_id", "slug"), _text("name")), pk=("owner_id",)),
        Table(
            "owner_tenure",
            (
                Col("owner_id", "slug", ref=OWNER_REF),
                Col("franchise_id", "code", ref=FRANCHISE_REF),
                _int("start_season"),
                _int("start_week"),
                _int("end_season", nullable=True),
                _int("end_week", nullable=True),
            ),
            pk=("owner_id", "franchise_id", "start_season"),
        ),
        Table(
            "players",
            (
                Col("player_id", "slug"),
                _text("full_name"),
                _enum("position", POSITIONS),
                _int("espn_id", nullable=True),
                _enum("source", SOURCES),
            ),
            pk=("player_id",),
            unique=(("espn_id",),),
        ),
        Table(
            "player_aliases",
            (
                _text("alias"),
                _int("season", nullable=True),
                Col("franchise_id", "code", nullable=True, ref=FRANCHISE_REF),
                Col("player_id", "slug", nullable=True, ref=PLAYER_REF),  # blank = empty slot
                _enum("source", SOURCES),
                _text("note", nullable=True),
            ),
            pk=("alias", "season", "franchise_id"),
        ),
        Table(
            "games",
            (
                _int("game_id"),
                _int("season", ref=SEASON_REF),
                _int("week"),
                Col("away_franchise", "code", ref=FRANCHISE_REF),
                Col("home_franchise", "code", ref=FRANCHISE_REF),
                _int("home_bonus"),
                _int("away_final"),
                _int("home_final"),
                _enum("source", SOURCES),
            ),
            pk=("game_id",),
            unique=(("season", "week", "home_franchise"), ("season", "week", "away_franchise")),
        ),
        _starts("starts", "games"),
        Table(
            "playoff_games",
            (
                _int("game_id"),
                _int("season", ref=SEASON_REF),
                _int("week"),
                Col("type_code", "intenum", values=frozenset(PLAYOFF_TYPES)),
                Col("away_side", "side_id"),
                Col("home_side", "side_id"),
                _int("away_seed", nullable=True),
                _int("home_seed", nullable=True),
                _int("hfa_adjustment"),
                _int("away_final"),
                _int("home_final"),
                _enum("source", SOURCES),
            ),
            pk=("game_id",),
        ),
        _starts("playoff_starts", "playoff_games"),
        Table(
            "transactions",
            (
                _int("transaction_id"),
                _int("season"),
                _int("week"),
                Col("party_a", "party"),
                Col("party_a_players", "list", nullable=True, ref=PLAYER_REF),
                _int("party_a_cash", nullable=True),
                Col("party_a_picks", "list", nullable=True),
                Col("party_b", "party"),
                Col("party_b_players", "list", nullable=True, ref=PLAYER_REF),
                _int("party_b_cash", nullable=True),
                Col("party_b_picks", "list", nullable=True),
            ),
            pk=("transaction_id",),
        ),
        Table(
            "award_votes",
            (
                _int("vote_id"),
                _enum("award", AWARDS),
                _int("season"),
                _text("nominee"),
                Col("player_id", "slug", nullable=True, ref=PLAYER_REF),
                Col("owner_id", "slug", nullable=True, ref=OWNER_REF),
                Col("vote_value", "num"),
                _text("blurb", nullable=True),
            ),
            pk=("vote_id",),
        ),
        Table(
            "images",
            (
                _enum("entity_type", IMAGE_ENTITY_TYPES),
                _text("entity_id"),
                _text("path"),
                _text("source_drive_id", nullable=True),
            ),
            pk=("entity_type", "entity_id"),
        ),
    )
}
