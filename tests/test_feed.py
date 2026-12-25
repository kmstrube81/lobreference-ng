"""build/feed.py: the LOB Feed's posts (the bot's `feed` branch) -> data/feed.json, monthly archives and feed.xml."""

import json
import xml.etree.ElementTree as ET

import pytest

from build import feed


def _post(i, **kw):
    p = {
        "id": f"p{i}",
        "time": f"2026-12-{10 + i:02}T18:0{i % 10}:00Z",
        "persona": "beatermetrics",
        "text": f"Final: Ninja Hippos 13{i}.4, Lodge Moose 118.2",
        "link": "boxscores.html?year=2026&week=15&game=101",
        "via": None,
        "kind": "final",
    }
    p.update(kw)
    return p


def _write(tmp_path, posts):
    (tmp_path / "posts.json").write_text(json.dumps(posts), encoding="utf-8")
    return tmp_path


def test_personas_have_avatars():
    known = feed.personas()
    assert {"beatermetrics", "gr-wire", "flopper", "sideline-sal"} <= set(known)
    assert known["flopper"]["name"] == "MrDrProf_Flopper"


def test_no_branch_means_an_empty_feed(tmp_path):
    files, xml = feed.build(tmp_path)
    assert files == {"feed.json": {"personas": feed.personas(), "posts": [], "months": [], "total": 0, "updated": None}}
    assert ET.fromstring(xml).find("channel/title").text == "LOB Feed"


@pytest.mark.parametrize(
    ("change", "why"),
    [
        ({"persona": "nobody"}, "unknown persona"),
        ({"id": "Bad Id"}, "bad id"),
        ({"time": "2026-12-24 18:00"}, "bad time"),
        ({"text": "x" * 501}, "bad text"),
        ({"text": "bell\x07"}, "bad text"),
        ({"link": "javascript:alert(1)"}, "bad link"),
        ({"link": "http://example.com"}, "bad link"),
        ({"link": "../etc/passwd"}, "bad link"),
        ({"via": ""}, "bad via"),
        ({"kind": "<b>"}, "bad kind"),
        ({"tags": [{"text": "@Gibbs", "href": "player.html?player=gibbs"}]}, "bad tags"),  # not in the text
        ({"tags": [{"text": "#Hippos", "href": "javascript:alert(1)"}], "text": "#Hippos win"}, "bad tags"),
        ({"tags": [{"text": "#<b>", "href": "team.html?team=NH"}], "text": "#<b> win"}, "bad tags"),
        ({"tags": "#Hippos"}, "bad tags"),
    ],
)
def test_bad_posts_are_dropped(change, why):
    known = feed.personas()
    assert feed.problem(_post(1), known) is None
    assert feed.problem(_post(1, **change), known) == why


def test_build_orders_archives_and_drops(tmp_path, capsys):
    posts = [_post(1), _post(3, link="https://www.rotowire.com/football/news.php?id=1", via="RotoWire"), _post(2)]
    posts += [_post(4, persona="nobody"), _post(1, text="duplicate id")]
    posts.append(_post(5, time="2026-11-30T23:00:00Z"))
    files, _ = feed.build(_write(tmp_path, posts))
    data = files["feed.json"]
    assert [p["id"] for p in data["posts"]] == ["p3", "p2", "p1", "p5"]  # newest first
    assert data["months"] == ["2026-12", "2026-11"] and data["updated"] == "2026-12-13T18:03:00Z"
    assert [p["id"] for p in files["feed/2026-11.json"]["posts"]] == ["p5"]
    out = capsys.readouterr().out
    assert "dropped post 'p4': unknown persona" in out and "dropped post 'p1': duplicate id" in out


def test_rss_is_escaped_and_absolute(tmp_path):
    posts = [_post(1, text='Sal says <b>"Hippos" & Moose</b>'), _post(2, link="https://example.com/a?b=1&c=2", via="X")]
    _, xml = feed.build(_write(tmp_path, posts))
    items = ET.fromstring(xml).findall("channel/item")
    assert [i.find("guid").text for i in items] == [
        "https://www.leagueofbrothers.com/feed#p-p2",
        "https://www.leagueofbrothers.com/feed#p-p1",
    ]
    assert items[0].find("description").text.endswith("(via X) https://example.com/a?b=1&c=2")
    assert items[1].find("description").text.startswith('Sal says <b>"Hippos" & Moose</b> https://www.leagueofbrothers')
    assert "<b>" not in xml  # escaped in the file itself
    assert items[0].find("pubDate").text == "Sat, 12 Dec 2026 18:02:00 GMT"


def test_latest_is_capped(tmp_path):
    posts = [_post(1, id=f"p{i}", time=f"2026-12-01T{i // 60:02}:{i % 60:02}:00Z") for i in range(250)]
    files, xml = feed.build(_write(tmp_path, posts))
    assert len(files["feed.json"]["posts"]) == feed.LATEST
    assert len(files["feed/2026-12.json"]["posts"]) == 250
    assert len(ET.fromstring(xml).findall("channel/item")) == feed.RSS_ITEMS


def test_tags_are_kept(tmp_path):
    tags = [
        {"text": "#Hippos", "href": "team.html?team=NH"},
        {"text": "@JahmyrGibbs", "href": "player.html?player=jahmyr-gibbs"},
    ]
    files, _ = feed.build(_write(tmp_path, [_post(1, text="@JahmyrGibbs carries the #Hippos.", tags=tags), _post(2)]))
    posts = files["feed.json"]["posts"]
    assert posts[1]["tags"] == tags and "tags" not in posts[0]
