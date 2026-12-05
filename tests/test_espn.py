"""ingest/espn.py, tested on saved JSON only (CLAUDE.md: no network in tests)."""

from __future__ import annotations

import json
from collections import Counter

import pytest

from ingest import espn
from ingest.common import RAW


def season(year: int) -> dict:
    return json.loads((RAW / "espn" / str(year) / "season.json").read_text(encoding="utf-8"))


# ---------------------------------------------------------------- season / schedule
def test_2025_schedule_parses_and_reproduces_final_records():
    rows = espn.parse_schedule(season(2025))
    regular = [r for r in rows if r["period"] <= 14]
    assert Counter(r["period"] for r in regular) == {p: 4 for p in range(1, 15)}
    wins: Counter = Counter()
    for r in regular:  # totals include the +2 home bonus; home team wins ties (decisions §3)
        wins[r["home_franchise"] if r["home_total"] >= r["away_total"] else r["away_franchise"]] += 1
    # decisions §6: ESPN final 2025 regular-season records
    assert dict(wins) == {"RM": 9, "499": 9, "NH": 8, "CC": 8, "Arms": 7, "BB": 6, "BR": 5, "LM": 4}


def test_2025_week_10_nh_arms_is_the_110_110_tie_nh_wins_at_home():
    r = next(
        r
        for r in espn.parse_schedule(season(2025))
        if r["period"] == 10 and "NH" in (r["home_franchise"], r["away_franchise"])
    )
    assert (r["home_franchise"], r["away_franchise"]) == ("NH", "Arms")
    assert r["home_total"] == r["away_total"] == 110


def test_2025_playoff_hfa_adjustments():
    adj = sorted(r["home_adjustment"] for r in espn.parse_schedule(season(2025)) if r["period"] == 15)
    assert adj[-2:] == [8, 8]  # decisions §3: RM vs CC +8, 499 vs NH +8


def test_unknown_team_id_fails_loudly():
    data = season(2025)
    data["schedule"][0]["home"]["teamId"] = 99
    with pytest.raises(espn.EspnSchemaError, match="unknown ESPN team id"):
        espn.parse_schedule(data)


# ---------------------------------------------------------------- weekly lineups (synthetic fixture per decisions §7)
def _entry(slot_id: int, pid: int, name: str, pos: int, pts: float) -> dict:
    return {
        "lineupSlotId": slot_id,
        "playerPoolEntry": {"appliedStatTotal": pts, "player": {"id": pid, "fullName": name, "defaultPositionId": pos}},
    }


def _side(team: int, base: int) -> dict:
    lineup = [(0, 1), (2, 2), (4, 3), (5, 4), (6, 4), (23, 2), (23, 3), (16, 16), (17, 5)]
    entries = [_entry(s, base + i, f"P{base + i}", pos, float(i)) for i, (s, pos) in enumerate(lineup)]
    entries.append(_entry(20, base + 50, "Bench Guy", 2, 30.0))  # bench: not a start
    entries.append(_entry(21, base + 60, "IR Guy", 3, 0.0))  # IR: not a start
    return {"teamId": team, "rosterForCurrentScoringPeriod": {"entries": entries}}


def week_fixture(week: int = 3) -> dict:
    return {
        "id": espn.LEAGUE_ID,
        "seasonId": 2025,
        "schedule": [
            {"id": 1, "matchupPeriodId": week, "away": _side(6, 100), "home": _side(3, 200)},
            {"id": 2, "matchupPeriodId": week + 1, "away": _side(1, 300), "home": _side(2, 400)},
        ],
    }


def test_parse_lineups_maps_slots_and_skips_bench_and_ir():
    rows = espn.parse_lineups(week_fixture(), 3)
    assert len(rows) == 18  # only the week-3 matchup, 9 per side
    away = [r for r in rows if r["side"] == "away"]
    assert {r["franchise_id"] for r in away} == {"Arms"}
    assert [r["slot"] for r in away] == ["QB", "RB", "WR", "WRTE", "TE", "FLEX1", "FLEX2", "DST", "K"]
    assert away[3]["position"] == "TE"  # a TE in the WR/TE slot
    assert "Bench Guy" not in {r["full_name"] for r in rows}


def test_unknown_lineup_slot_fails_loudly():
    data = week_fixture()
    data["schedule"][0]["away"]["rosterForCurrentScoringPeriod"]["entries"][0]["lineupSlotId"] = 7
    with pytest.raises(espn.EspnSchemaError, match="unknown lineupSlotId 7"):
        espn.parse_lineups(data, 3)


def test_empty_slot_is_recorded_not_an_error():
    # 2025 week 15: Arms started nobody at D/ST. Real data, so it's kept as an empty slot with 0 points.
    data = week_fixture()
    entries = data["schedule"][0]["home"]["rosterForCurrentScoringPeriod"]["entries"]
    entries[:] = [e for e in entries if e["lineupSlotId"] != 16]
    rows = espn.parse_lineups(data, 3)
    empty = [r for r in rows if r.get("empty")]
    assert len(rows) == 18
    assert [(r["franchise_id"], r["slot"], r["full_name"], r["points"]) for r in empty] == [("NH", "DST", None, 0)]


def test_duplicate_slot_fails_loudly():
    data = week_fixture()
    entries = data["schedule"][0]["home"]["rosterForCurrentScoringPeriod"]["entries"]
    entries[0]["lineupSlotId"] = 2  # two RBs in the single RB slot
    with pytest.raises(espn.EspnSchemaError, match="duplicate slots"):
        espn.parse_lineups(data, 3)


def test_missing_roster_fails_loudly():
    data = week_fixture()
    del data["schedule"][0]["home"]["rosterForCurrentScoringPeriod"]
    with pytest.raises(espn.EspnSchemaError, match="rosterForCurrentScoringPeriod"):
        espn.parse_lineups(data, 3)


# ---------------------------------------------------------------- privacy
def test_strip_personal_removes_names_and_swids():
    guid = "{0AE90E97-8357-409F-9847-8C8B55882B0D}"
    data = {
        "members": [{"id": guid, "firstName": "A", "lastName": "B", "displayName": "c", "notificationSettings": []}],
        "teams": [{"owners": [guid], "primaryOwner": guid}],
        "other": "{11111111-2222-3333-4444-555555555555}",
    }
    out = espn.strip_personal(data)
    text = json.dumps(out)
    assert out["members"] == [{"id": "member-1"}]
    assert out["teams"][0] == {"owners": ["member-1"], "primaryOwner": "member-1"}
    assert out["other"] == "member-unknown"
    assert "firstName" not in text and "{" + "0AE9" not in text


def test_saved_raw_files_have_no_personal_fields():
    for path in (RAW / "espn").rglob("*.json"):
        text = path.read_text(encoding="utf-8")
        assert not espn.GUID_RE.search(text), path
        members = json.loads(text).get("members", [])
        assert not any(k in m for m in members for k in espn.PERSONAL_MEMBER_FIELDS), path


# ---------------------------------------------------------------- HTTP failure modes (fake session, no network)
class FakeResp:
    def __init__(self, status: int, body):
        self.status_code, self._body = status, body

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError(self.status_code)

    def json(self):
        if isinstance(self._body, str):
            raise ValueError("not json")
        return self._body


class FakeSession:
    def __init__(self, resp):
        self.resp, self.calls = resp, []

    def get(self, url, params, cookies, timeout):
        self.calls.append((url, params))
        return self.resp


@pytest.fixture
def fake_cookies(monkeypatch):
    monkeypatch.setattr(espn, "_load_dotenv", lambda *a, **k: None)
    monkeypatch.setenv("ESPN_S2", "x")
    monkeypatch.setenv("ESPN_SWID", "{y}")


@pytest.mark.parametrize("status", [401, 403])
def test_auth_failure_says_refresh_cookies(fake_cookies, status):
    with pytest.raises(espn.EspnAuthError, match="refresh"):
        espn.fetch_json(2025, espn.season_params(), session=FakeSession(FakeResp(status, {})))


def test_html_login_page_is_a_schema_error(fake_cookies):
    with pytest.raises(espn.EspnSchemaError, match="login page"):
        espn.fetch_json(2025, espn.season_params(), session=FakeSession(FakeResp(200, "<html>")))


def test_wrong_league_is_a_schema_error(fake_cookies):
    with pytest.raises(espn.EspnSchemaError, match="unexpected response"):
        espn.fetch_json(2025, espn.season_params(), session=FakeSession(FakeResp(200, {"id": 1})))


def test_request_uses_the_one_base_url(fake_cookies):
    s = FakeSession(FakeResp(200, {"id": espn.LEAGUE_ID}))
    espn.fetch_json(2025, espn.week_params(4), session=s)
    url, params = s.calls[0]
    assert url == f"{espn.BASE_URL}seasons/2025/segments/0/leagues/959021"
    assert ("scoringPeriodId", "4") in params and ("view", "mBoxscore") in params


def test_missing_cookies_fail_before_any_request(monkeypatch):
    monkeypatch.setattr(espn, "_load_dotenv", lambda *a, **k: None)
    monkeypatch.delenv("ESPN_S2", raising=False)
    monkeypatch.delenv("ESPN_SWID", raising=False)
    s = FakeSession(FakeResp(200, {}))
    with pytest.raises(espn.EspnAuthError, match="must be set"):
        espn.fetch_json(2025, espn.season_params(), session=s)
    assert s.calls == []


# ---------------------------------------------------------------- draft (synthetic responses: no saved draft yet)
DRAFT = {"id": espn.LEAGUE_ID, "draftDetail": {"drafted": True, "picks": [
    {"overallPickNumber": 1, "teamId": 4, "playerId": 4241389, "bidAmount": 140, "keeper": True},
    {"overallPickNumber": 25, "teamId": 7, "playerId": 4890973, "bidAmount": 61, "keeper": False},
]}}  # fmt: skip
TOTALS = {"players": [
    {"id": 4241389, "player": {"stats": [
        {"seasonId": 2025, "statSourceId": 0, "statSplitTypeId": 0, "appliedTotal": 279.4},
        {"seasonId": 2025, "statSourceId": 1, "statSplitTypeId": 0, "appliedTotal": 300.0},  # projection
        {"seasonId": 2025, "statSourceId": 0, "statSplitTypeId": 1, "appliedTotal": 20.0},  # one week
    ]}},
    {"id": 4890973, "player": {"stats": []}},
]}  # fmt: skip


def test_parse_draft():
    rows = espn.parse_draft(DRAFT)
    assert rows == [
        {"pick": 1, "franchise_id": "RM", "espn_id": 4241389, "price": 140, "keeper": True},
        {"pick": 25, "franchise_id": "BB", "espn_id": 4890973, "price": 61, "keeper": False},
    ]
    assert espn.parse_draft({"draftDetail": {"drafted": True, "inProgress": False}}) == []
    with pytest.raises(espn.EspnSchemaError):
        espn.parse_draft({"draftDetail": {"picks": [{"teamId": 4, "playerId": 1}]}})
    with pytest.raises(espn.EspnSchemaError):
        espn.parse_draft({"draftDetail": {"picks": [{"teamId": 99, "playerId": 1, "bidAmount": 1, "keeper": False}]}})


def test_parse_season_totals_uses_actual_full_season():
    assert espn.parse_season_totals(TOTALS, 2025) == {4241389: 279.4}
    assert espn.parse_season_totals(TOTALS, 2024) == {}


def test_player_filter_header():
    import json

    f = json.loads(espn.player_filter([3, 1, 2])["X-Fantasy-Filter"])
    assert f == {"players": {"filterIds": {"value": [1, 2, 3]}, "limit": 3}}
    f = json.loads(espn.player_filter([2, 1], stats_season=2023, limit=False)["X-Fantasy-Filter"])
    top = {"value": 16, "additionalValue": ["002023", "102023"]}
    assert f == {"players": {"filterIds": {"value": [1, 2]}, "filterStatsForTopScoringPeriodIds": top}}


def test_fetch_draft_writes_both_files(monkeypatch, tmp_path):
    calls = []

    def fake_fetch(season, params, session=None, headers=None, check_league=True):
        calls.append((season, params[0][1], check_league))
        return DRAFT if params[0][1] == "mDraftDetail" else TOTALS

    monkeypatch.setattr(espn, "fetch_json", fake_fetch)
    monkeypatch.setattr(espn, "ESPN_DIR", tmp_path)
    paths = espn.fetch_draft(2026)
    assert [p.name for p in paths] == ["draft.json", "player-totals-2025.json"]
    assert calls[1] == (2026, "kona_playercard", False)


def test_fetch_draft_falls_back_and_keeps_the_draft(monkeypatch, tmp_path):
    """A 400 from one request shape moves on to the next; if none works, the draft is still saved."""
    import requests

    tried = []

    def fake_fetch(season, params, session=None, headers=None, check_league=True):
        view = params[0][1]
        if view == "mDraftDetail":
            return DRAFT
        tried.append((season, view))
        if view == "kona_player_info":
            return TOTALS
        raise requests.HTTPError("400 Client Error")

    monkeypatch.setattr(espn, "fetch_json", fake_fetch)
    monkeypatch.setattr(espn, "ESPN_DIR", tmp_path)
    paths = espn.fetch_draft(2026)
    assert tried == [(2026, "kona_playercard"), (2025, "kona_playercard"), (2025, "kona_player_info")]
    assert [p.name for p in paths] == ["draft.json", "player-totals-2025.json"]

    tried.clear()
    monkeypatch.setattr(espn, "fetch_json", lambda s, p, **k: DRAFT if p[0][1] == "mDraftDetail" else {"players": []})
    assert [p.name for p in espn.fetch_draft(2026)] == ["draft.json"]
