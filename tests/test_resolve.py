"""ingest/resolve.py: an ingest PR's player questions answered by ticking a checkbox (Kasey, 2026-12-16)."""

import json
import shutil

import pytest
import yaml

from ingest import players, resolve, weekly
from ingest.common import DATA

QUESTION = {"espn_id": 4429084, "name": "Anthony Richardson Sr.", "position": "QB", "why": "may be",
            "candidates": [{"player_id": "anthony-richardson", "full_name": "Anthony Richardson"}]}  # fmt: skip


def _tick(body: str, text: str) -> str:
    """Tick the box whose line contains `text`, as GitHub does when Kasey clicks it."""
    lines = body.splitlines()
    i = next(i for i, ln in enumerate(lines) if text in ln and "- [ ]" in ln)
    lines[i] = lines[i].replace("- [ ]", "- [x]", 1)
    return "\n".join(lines)


def _event(body: str) -> dict:
    return {"number": 62, "sender": {"login": "kasey"}, "pull_request": {"body": body}}


@pytest.fixture
def links(tmp_path):
    path = tmp_path / "espn_links.yaml"
    shutil.copy(players.LINKS, path)
    return path


def test_section_lists_a_box_per_answer():
    lines = resolve.section([QUESTION])
    boxes = [ln for ln in lines if ln.startswith("- [ ]")]
    assert len(boxes) == 2
    assert boxes[0].startswith("- [ ] Same player as **anthony-richardson** (Anthony Richardson)")
    assert boxes[1].startswith("- [ ] A different player: add Anthony Richardson Sr. as a new player")
    assert resolve.choices("\n".join(lines)) == ([], None)  # nothing ticked yet


def test_ticked_box_is_saved(links):
    body = "\n".join(resolve.section([QUESTION]))
    new = resolve.apply(_event(_tick(body, "Same player")), links)
    assert [(e["espn_id"], e["player_id"], e["espn_name"]) for e in new] == [
        (4429084, "anthony-richardson", "Anthony Richardson Sr.")
    ]
    saved = yaml.safe_load(links.read_text(encoding="utf-8"))[-1]
    assert saved["reason"] == "same player as anthony-richardson (ticked on PR #62)"
    assert saved["source"].startswith("kasey on PR #62, ")
    assert players.load_links(links)[0][4429084] == "anthony-richardson"
    assert "# ESPN player id -> site player" in links.read_text(encoding="utf-8")  # comments kept
    assert resolve.apply(_event(_tick(body, "Same player")), links) == []  # ticked again: already saved


def test_distinct(links):
    body = "\n".join(resolve.section([QUESTION]))
    resolve.apply(_event(_tick(body, "A different player")), links)
    assert 4429084 in players.load_links(links)[1]


@pytest.mark.parametrize(
    ("edit", "message"),
    [
        (lambda b: _tick(_tick(b, "Same player"), "A different player"), "two boxes are ticked"),
        (lambda b: _tick(b, "Same player").replace('anthony-richardson"', 'nobody"'), "isn't a player"),
        (lambda b: _tick(b, "Same player").replace('"espn_id": 4429084', '"espn_id": 4241372'), "already saved"),
    ],
)
def test_bad_ticks_save_nothing(links, edit, message):
    before = links.read_text(encoding="utf-8")
    with pytest.raises(resolve.ResolveError, match=message):
        resolve.apply(_event(edit("\n".join(resolve.section([QUESTION])))), links)
    assert links.read_text(encoding="utf-8") == before


def test_state_round_trip(tmp_path):
    log = tmp_path / "fetch.json"
    log.write_text(json.dumps({"season": 2026, "weeks": [14], "note": "a -- b -->"}), encoding="utf-8")
    line = resolve.state("weekly", log)
    assert line.count("-->") == 1  # the note can't end the hidden comment early
    assert resolve.choices(f"text\n\n{line}\n") == ([], {"kind": "weekly", "log": json.loads(log.read_text())})


def test_main_restores_the_run(tmp_path, monkeypatch, links):
    monkeypatch.setattr(weekly, "FETCH_LOG", tmp_path / "fetch.json")
    monkeypatch.setattr(resolve.apply, "__defaults__", (links, DATA / "players.csv"))
    out = tmp_path / "out"
    monkeypatch.setenv("GITHUB_OUTPUT", str(out))
    state = '<!-- ingest-state {"kind": "weekly", "log": {"season": 2026, "weeks": [14]}} -->'
    body = _tick("\n".join(resolve.section([QUESTION])), "Same player") + "\n\n" + state
    (tmp_path / "event.json").write_text(json.dumps(_event(body)), encoding="utf-8")
    resolve.main(["apply", "--event", str(tmp_path / "event.json"), "--errors", str(tmp_path / "errors.md")])
    assert out.read_text() == "applied=true\nkind=weekly\n"
    assert json.loads((tmp_path / "fetch.json").read_text()) == {"season": 2026, "weeks": [14]}
    assert not (tmp_path / "errors.md").exists()


def test_main_reports_problems(tmp_path, monkeypatch, links):
    monkeypatch.setattr(resolve.apply, "__defaults__", (links, DATA / "players.csv"))
    out = tmp_path / "out"
    monkeypatch.setenv("GITHUB_OUTPUT", str(out))
    body = _tick("\n".join(resolve.section([QUESTION])), "Same player")  # no ingest-state line
    (tmp_path / "event.json").write_text(json.dumps(_event(body)), encoding="utf-8")
    resolve.main(["apply", "--event", str(tmp_path / "event.json"), "--errors", str(tmp_path / "errors.md")])
    assert out.read_text() == "applied=false\nkind=\n"
    assert "ingest-state" in (tmp_path / "errors.md").read_text()


def test_summary_shows_the_questions(tmp_path, monkeypatch):
    for f in DATA.glob("*.csv"):
        shutil.copy(f, tmp_path)
    reports = tmp_path / "reports"
    reports.mkdir()
    (reports / "player_questions.json").write_text(json.dumps([QUESTION]), encoding="utf-8")
    monkeypatch.setattr(weekly, "REPORTS", reports)
    monkeypatch.setattr(weekly, "FETCH_LOG", tmp_path / "fetch.json")
    (tmp_path / "fetch.json").write_text('{"season": 2026, "weeks": [14], "draft": false, "note": ""}')
    text = weekly.summary(tmp_path, 2026, None)
    assert "### ❓ Player questions (1): tick one box for each" in text
    assert "- [ ] Same player as **anthony-richardson**" in text
