"""Phase 5c Issue forms: reading an issue, the checks posted back, and how saved forms feed the import."""

from __future__ import annotations

import copy
import json
from pathlib import Path

import openpyxl
import pytest
import yaml

from ingest import budgets, drive, forms
from ingest.common import ROOT
from ingest.workbook import WORKBOOK

TEMPLATES = ROOT / ".github" / "ISSUE_TEMPLATE"


def body(kind: str, **answers: str) -> str:
    """An issue body as GitHub writes it for a submitted form (unanswered fields: _No response_)."""
    return "\n\n".join(f"### {label}\n\n{answers.get(label, '') or forms.NO_RESPONSE}" for label in forms.LABELS[kind])


def event(kind: str, number: int = 7, **answers: str) -> dict:
    return {"issue": {"number": number, "body": body(kind, **answers)}}


def answers(**kw: str) -> dict:
    return {k.replace("_", " "): v for k, v in kw.items()}


BALLOT = {
    "Season": "2026",
    "Voter": "BB (USA Brother Beaters)",
    "MVP 1st place": "Christian McCaffrey",
    "MVP 2nd place": "Ja'Marr Chase",
    "Owner of the Year 1st place": "NH (Ninja Hippos)",
    "Hall of Fame yes votes": "Travis Kelce\n",
}


def test_templates_match_the_parser():
    kinds = {}
    for path in sorted(TEMPLATES.glob("[0-9]-*.yml")):
        d = yaml.safe_load(path.read_text(encoding="utf-8"))
        labels = [b["attributes"]["label"] for b in d["body"] if b["type"] != "markdown"]
        kinds[forms.detect(dict.fromkeys(labels, ""))] = labels
        teams = [b["attributes"]["options"] for b in d["body"] if b["type"] == "dropdown" and "Team" in str(b)]
        for options in teams:
            assert sorted(o.split(" (")[0] for o in options) == sorted(forms.CODES)
    assert set(kinds) == set(forms.LABELS)
    assert all(kinds[k] == forms.LABELS[k] for k in kinds)


def test_parse_body_reads_answers_and_blanks():
    got = forms.parse_body(body("ballot", **BALLOT).replace("\n", "\r\n"))
    assert got["MVP 1st place"] == "Christian McCaffrey"
    assert got["MVP 3rd place"] == ""
    assert got["Hall of Fame yes votes"] == "Travis Kelce"
    assert forms.detect(got) == "ballot"
    assert forms.detect({"### Something": "else"}) is None


def test_take_saves_a_ballot(tmp_path):
    log = forms.take(event("ballot", **BALLOT), forms_dir=tmp_path)
    saved = json.loads((tmp_path / "2026" / "issue-7.json").read_text(encoding="utf-8"))
    assert saved["form"] == "ballot" and saved["fields"]["Voter"] == "BB (USA Brother Beaters)"
    assert log["issue"] == 7 and log["title"] == "Award ballot form #7: 2026 award ballot from BB"
    votes = forms.Form(saved, forms.load_names()).votes()
    assert [(v["award"], v["player_id"] or v["owner_id"], v["vote_value"]) for v in votes] == [
        ("MVP", "christian-mccaffrey", 5),
        ("MVP", "ja-marr-chase", 3),
        ("OOTY", "mr-hippos", 5),
        ("HOF", "travis-kelce", 1),
    ]
    assert votes[2]["nominee"] == forms.load_names().owner_name["mr-hippos"]
    # the same owner can't vote twice; an edit of the same issue rewrites its file
    with pytest.raises(forms.FormError, match="issue #7 already has this"):
        forms.take(event("ballot", number=8, **BALLOT), forms_dir=tmp_path)
    forms.take(event("ballot", **{**BALLOT, "MVP 2nd place": ""}), forms_dir=tmp_path)
    assert "Ja'Marr" not in (tmp_path / "2026" / "issue-7.json").read_text(encoding="utf-8")


@pytest.mark.parametrize(
    ("kind", "fields", "message"),
    [
        ("ballot", {**BALLOT, "MVP 1st place": "Christian McCafrey"}, "did you mean Christian McCaffrey"),
        ("ballot", {**BALLOT, "MVP 2nd place": "Christian McCaffrey"}, "already on this ballot"),
        ("ballot", {**BALLOT, "Season": "2025"}, "workbook already has the 2025 award panels"),
        ("ballot", {**BALLOT, "Season": "2023"}, "already in the Drive records"),
        ("ballot", {**BALLOT, "MVP 1st place": ""}, "required: MVP 1st place"),
        ("trade", {"Season": "2026", "Week": "3", "Team A": "BB (x)", "Team B": "BB (x)"}, "the same team"),
        ("trade", {"Season": "2026", "Week": "3", "Team A": "BB (x)", "Team B": "RM (x)"}, "neither team sends"),
        ("trade", {"Season": "2026", "Week": "30", "Team A": "BB", "Team B": "RM"}, "Week: '30'"),
        (
            "trade",
            {"Season": "2026", "Week": "3", "Team A": "BB", "Team B": "RM", "Team A sends: rookie picks": "first"},
            "should look like `2027`",
        ),
        ("keepers", {"Season": "2026", "Team": "BB", "Keepers": "Puka Nacua"}, "should look like `Puka Nacua"),
        ("cash", {"Season": "2026", "Week": "2", "Team": "XX", "Direction": forms.PAYS, "Amount": "5"}, "isn't one"),
    ],
)
def test_take_reports_problems(tmp_path, kind, fields, message):
    with pytest.raises(forms.FormError, match=message):
        forms.take(event(kind, **fields), forms_dir=tmp_path)
    assert not list(tmp_path.rglob("*.json"))


def test_take_ignores_other_issues(tmp_path):
    assert forms.take({"issue": {"number": 1, "body": "The site is down"}}, forms_dir=tmp_path) is None


def test_main_writes_errors_for_the_comment(tmp_path, monkeypatch):
    ev = tmp_path / "event.json"
    ev.write_text(json.dumps(event("ballot", **{**BALLOT, "Season": "2023"})), encoding="utf-8")
    out = tmp_path / "out"
    monkeypatch.setenv("GITHUB_OUTPUT", str(out))
    assert forms.main(["take", "--event", str(ev), "--errors", str(tmp_path / "e.md")]) == 0
    assert "Drive records" in (tmp_path / "e.md").read_text(encoding="utf-8")
    assert out.read_text(encoding="utf-8") == "taken=false\n"


# ------------------------------------------------------------ the import
@pytest.fixture(scope="module")
def imp() -> drive.Importer:
    i = drive.Importer()
    i.build_all()
    return i


def save(forms_dir: Path, number: int, kind: str, **fields: str) -> None:
    record = forms.take(event(kind, number=number, **fields), forms_dir=forms_dir)
    assert record is not None


class NoSheet:
    """The real workbook without one season's sheet (a season kept only through ESPN and the forms)."""

    def __init__(self, season: int) -> None:
        self.wb = openpyxl.load_workbook(WORKBOOK, read_only=True, data_only=True)
        self.sheetnames = [n for n in self.wb.sheetnames if n != str(season)]

    def __getitem__(self, name):
        if name not in self.sheetnames:
            raise KeyError(name)
        return self.wb[name]


def ledger(imp, forms_dir: Path, wb=None) -> budgets.Ledger:
    tables = copy.deepcopy(imp.tables)
    tables["transactions"] = [t for t in tables["transactions"] if t["season"] < budgets.FIRST]
    subs = forms.Submissions(forms.load_names(), forms_dir)
    led = budgets.Ledger(tables, lambda _m: None, imp.team_name, wb=wb, forms=subs)
    led.run()
    return led


def test_award_forms_count_only_without_workbook_panels(imp, tmp_path):
    save(tmp_path, 7, "ballot", **BALLOT)
    winner = {"Season": "2026", "Award": "Jay Cutler Award", "Winner": "ESPN", "Blurb": "The app went down."}
    save(tmp_path, 8, "winner", **winner)
    (tmp_path / "2025").mkdir()  # saved before the workbook had 2025's panels: the workbook wins
    (tmp_path / "2025" / "issue-9.json").write_text(
        json.dumps({"form": "winner", "issue": 9, "season": 2025, "fields": {**winner, "Season": "2025"}}),
        encoding="utf-8",
    )
    tables = {"award_votes": copy.deepcopy(imp.tables["award_votes"])}
    subs = forms.Submissions(forms.load_names(), tmp_path)
    forms.build_awards(tables, subs, {2024, 2025})
    new = tables["award_votes"][len(imp.tables["award_votes"]) :]
    assert [(v["award"], v["season"], v["nominee"], v["vote_value"]) for v in new][-1] == (
        "CUTLER",
        2026,
        "ESPN",
        1,
    )
    assert new[-1]["blurb"] == "The app went down." and new[-1]["player_id"] is None
    assert len(new) == 5
    report = subs.report()
    assert "| #7 | 2026 award ballot from BB | 4 award votes |" in report
    assert "| #9 | 2025 Jay Cutler Award: ESPN | not used: the workbook has 2025 award panels |" in report


def test_a_workbook_trade_entered_again_counts_once(imp, tmp_path):
    # tests/test_weekly.py: the workbook's 2026 week 12 trade, entered with the teams the other way round
    trade = {"Season": "2026", "Week": "12", "Team A": "NH", "Team B": "BR"}
    trade["Team A sends: players"] = "Cam Skattebo\nRashee Rice"
    trade["Team B sends: players"] = "Tee Higgins\nTravis Etienne"
    save(tmp_path, 11, "trade", **trade)
    save(tmp_path, 12, "cash", **{"Season": "2026", "Week": "13", "Team": "LM", "Direction": forms.PAYS,
         "Amount": "5", "Reason": "late lineup fine"})  # fmt: skip
    led = ledger(imp, tmp_path)
    base = [t for t in imp.tables["transactions"] if t["season"] >= budgets.FIRST]
    assert len(led.rows) - len([t for t in led.rows if t["season"] < budgets.FIRST]) == len(base) + 1
    assert led.rows[-1]["party_a"] == "LM" and led.rows[-1]["party_a_cash"] == 5
    assert led.balance("LM", (9999, 99)) == imp.budgets.balance("LM", (9999, 99)) - 5
    assert led.forms.status[11] == "not used: the workbook lists the same trade"


def test_a_season_without_a_workbook_sheet(imp, tmp_path):
    """2026 as if the workbook had no sheet: deposits by the rule, keepers and rookie picks from a form, the
    formula for everyone else, and the forms' trade."""
    save(tmp_path, 21, "keepers", **{"Season": "2026", "Team": "Arms", "Keepers": "Puka Nacua $99"})
    save(tmp_path, 22, "trade", **{"Season": "2026", "Week": "4", "Team A": "BB", "Team B": "RM",
         "Team A sends: cash": "$10", "Team B sends: rookie picks": "2027"})  # fmt: skip
    led = ledger(imp, tmp_path, wb=NoSheet(2026))
    rows = [t for t in led.rows if t["season"] == 2026]
    deposits = {t["party_a"]: t["party_b_cash"] for t in rows if t["week"] == -1}
    end_2025 = {c: led.balance(c, (2025, 99)) for c in led.codes}
    assert deposits == {c: max(0, min(600, 750 - end_2025[c])) for c in led.codes}
    keepers = {t["party_b_players"][0]: t["party_a_cash"] for t in rows if t["party_b"] == "Keeper"}
    assert keepers["puka-nacua"] == 99  # the form's cost (the workbook had $118)
    trade = [t for t in rows if t["week"] == 4 and t["party_b"] == "RM"]
    assert [(t["party_a_cash"], t["party_b_picks"]) for t in trade] == [(10, ["2027 RM"])]
    assert 2026 not in led.checks
    assert led.forms.status[22].startswith("transaction ")
    assert led.forms.status[21] == "keepers and rookie picks used"


def test_summary_for_a_form_pr(tmp_path, monkeypatch):
    from ingest import weekly
    from ingest.common import DATA

    for f in DATA.glob("*.csv"):
        (tmp_path / f.name).write_bytes(f.read_bytes())
    monkeypatch.setattr(weekly, "FETCH_LOG", tmp_path / "fetch.json")
    (tmp_path / "fetch.json").write_text(json.dumps({"season": 2026, "issue": 31, "source": "issue #31 (Cash form)"}))
    text = weekly.summary(tmp_path, 2026, None)
    assert text.startswith("From issue #31 (Cash form), season **2026**.")
    assert "Closes #31." in text
    assert "Games added" not in text and "standings" not in text  # nothing changed them


def test_keepers_trust_workbook_then_forms_then_espn(imp, tmp_path):
    """Kasey, 2026-12-06: workbook -> forms -> ESPN. Without the 2026 sheet, a Keepers form that marks Emeka Egbuka
    (Arms' $101 auction pick in ESPN) makes him a keeper at the form's cost, with no auction row; the transfer portal
    is a Trade form (the winner's rookie pick for the player) plus the player on the winner's Keepers form."""
    save(tmp_path, 31, "keepers", **{"Season": "2026", "Team": "Arms",
         "Keepers": "Emeka Egbuka $40\nAshton Jeanty $96"})  # fmt: skip
    save(tmp_path, 32, "trade", **{"Season": "2026", "Week": "0", "Team A": "Arms", "Team B": "BR",
         "Team A sends: rookie picks": "2026", "Team B sends: players": "Ashton Jeanty"})  # fmt: skip
    led = ledger(imp, tmp_path, wb=NoSheet(2026))
    rows = [t for t in led.rows if t["season"] == 2026 and t["week"] == 0]

    def charged(pid, party):
        return [t["party_a_cash"] for t in rows if t["party_b"] == party and t["party_b_players"] == [pid]]

    assert charged("emeka-egbuka", "Keeper") == [40] and charged("emeka-egbuka", "Auction") == []
    assert charged("ashton-jeanty", "Keeper") == [96] and charged("ashton-jeanty", "Portal") == []
    assert [t["party_a_picks"] for t in rows if t["party_b"] == "BR" and t["party_b_players"] == ["ashton-jeanty"]] == [
        ["2026 Arms"]
    ]
    assert any("emeka-egbuka is a $40 keeper in keepers form #31" in f for f in led.findings[2026])


def test_a_portal_trade_form_the_workbook_already_has_counts_once(imp, tmp_path):
    save(tmp_path, 33, "trade", **{"Season": "2026", "Week": "0", "Team A": "Arms", "Team B": "BR",
         "Team A sends: rookie picks": "2026", "Team B sends: players": "Ashton Jeanty"})  # fmt: skip
    led = ledger(imp, tmp_path)
    assert led.forms.status[33] == "not used: the workbook lists the same trade"
