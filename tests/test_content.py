"""build/content.py: the interim Home, Constitution and Gridiron Report pages from content/ (Phase 6)."""

import re

import pytest

from build import content
from build.build import SITE


@pytest.fixture(scope="module")
def files():
    return content.build()


@pytest.mark.parametrize(
    ("md", "html"),
    [
        ("**Preamble**  \nWe the Beckers", "<p><strong>Preamble</strong><br>\nWe the Beckers</p>"),
        ("a *b* and _c_, 2 * 3", "<p>a <em>b</em> and <em>c</em>, 2 * 3</p>"),
        ("1. one  \n2. two\\.", "<ol><li>one</li><li>two.</li></ol>"),
        ("* x\n* y\n\ntext", "<ul><li>x</li><li>y</li></ul>\n<p>text</p>"),
        ("# Rules", "<h2>Rules</h2>"),
        ("\\$20 \\*not bold\\*", "<p>$20 *not bold*</p>"),
        ("[Standings](standings.html)", '<p><a href="standings.html">Standings</a></p>'),
        ("<script>alert(1)</script> & co", "<p>&lt;script&gt;alert(1)&lt;/script&gt; &amp; co</p>"),
        ("[x](javascript:alert(1))", "<p>[x](javascript:alert(1))</p>"),
    ],
)
def test_markdown_subset(md, html):
    assert content.markdown(md) == html


def test_constitution(files):
    html = files["pages/constitution.json"]["html"]
    assert "<strong>Amendment 3: Playoff Seeding Tiebreaker (2019)</strong>" in html
    assert "<li><strong>Head to Head Percentage</strong></li>" in html
    assert "\\" not in html and "<script" not in html


def test_home_links_go_to_real_pages(files):
    html = files["pages/home.json"]["html"]
    links = re.findall(r'href="([^"]+)"', html)
    assert {"players.html", "standings.html", "hof.html", "gridiron.html", "constitution.html", "retort.html"} <= set(
        links
    )
    assert all((SITE / link).is_file() for link in links), links


def test_gridiron_issues(files):
    issues = files["gridiron.json"]["issues"]
    assert len(issues) == 214 and len({i["issue"] for i in issues}) == 214
    first_2024 = [i["label"] for i in issues if i["season"] == 2024][:3]
    assert first_2024 == ["Offseason #1", "Offseason #2", "Preseason"]  # the old page's order
    seasons = [i["season"] for i in issues]
    assert seasons == sorted(seasons, reverse=True)
    assert {i["label"] for i in issues} >= {"Week 7.1", "Offseason #5"}
    assert all("\t" not in i["headline"] and "  " not in i["headline"] for i in issues)


def test_gridiron_needs_a_doc_id(tmp_path):
    (tmp_path / "gr.csv").write_text("issue,week,year,headline,id\n1,1,2014,Headline,\n", encoding="utf-8")
    with pytest.raises(ValueError, match="no Google Doc id"):
        content.gridiron(tmp_path / "gr.csv")
