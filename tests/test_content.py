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
        ("> one *a*\n> two\n\nafter", "<blockquote><p>one <em>a</em>\ntwo</p></blockquote>\n<p>after</p>"),
        ("x\n\n---\n\ny", "<p>x</p>\n<hr>\n<p>y</p>"),
        ("a para\n---", "<p>a para\n---</p>"),
        ("\\> not a quote", "<p>&gt; not a quote</p>"),
        (
            "| Team | W |\n|---|:-:|\n| **NH** | 10 |\n| a \\| b | 4 |",
            '<div class="table-wrap"><table><thead><tr><th>Team</th><th>W</th></tr></thead><tbody>'
            "<tr><td><strong>NH</strong></td><td>10</td></tr><tr><td>a | b</td><td>4</td></tr></tbody></table></div>",
        ),
        ("![Logo](https://x.org/a.png)", '<p><img src="https://x.org/a.png" alt="Logo" loading="lazy"></p>'),
        ("![x](javascript:alert(1))", "<p>![x](javascript:alert(1))</p>"),
        ("![x](assets/../../etc)", "<p>![x](assets/../../etc)</p>"),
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


def test_local_images_must_exist():
    logo = next((SITE / "assets").rglob("*.png")).relative_to(SITE).as_posix()
    assert f'src="{logo}"' in content.markdown(f"![logo]({logo})")
    with pytest.raises(content.ContentError, match="upload it to site/assets/blog/missing.jpg"):
        content.markdown("![x](assets/blog/missing.jpg)")


def _post(folder, name, text):
    (folder / name).write_text(text, encoding="utf-8")


def test_blog(tmp_path):
    long = "word " * 80
    _post(tmp_path, "2026-12-01-first-post.md", "---\ntitle: First\n---\n\nHello *there*.\n\nMore.\n")
    _post(tmp_path, "2027-01-05-becker-bowl.md", f"---\ntitle: Becker Bowl\nauthor: Beatermetrics\n---\n{long}\n")
    _post(tmp_path, "README.md", "not a post")
    files = content.blog(tmp_path)
    posts = files["blog.json"]["posts"]
    assert [p["slug"] for p in posts] == ["becker-bowl", "first-post"]  # newest first
    assert posts[1] == {"slug": "first-post", "date": "2026-12-01", "title": "First", "author": None,
                        "summary": "Hello there."}  # fmt: skip
    assert posts[0]["author"] == "Beatermetrics"
    assert posts[0]["summary"].endswith("…") and len(posts[0]["summary"]) <= content.SUMMARY_CHARS + 1
    assert files["blog/first-post.json"]["html"] == "<p>Hello <em>there</em>.</p>\n<p>More.</p>"
    assert set(files) == {"blog.json", "blog/becker-bowl.json", "blog/first-post.json"}


@pytest.mark.parametrize(
    ("name", "text", "error"),
    [
        ("2026-12-01 First Post.md", "---\ntitle: x\n---\n", "name it YYYY-MM-DD"),
        ("2026-13-01-x.md", "---\ntitle: x\n---\n", "isn't a date"),
        ("2026-12-01-x.md", "no header", "start with a header"),
        ("2026-12-01-x.md", "---\nauthor: me\n---\nbody", "needs a title"),
        ("2026-12-01-x.md", "---\ntitle: x\ndate: 2026\n---\n", "only title: and author:"),
        ("2026-12-01-x.md", "---\ntitle: x\n---\n![a](assets/blog/nope.png)", "blog/2026-12-01-x.md: image"),
    ],
)
def test_bad_posts(tmp_path, name, text, error):
    _post(tmp_path, name, text)
    with pytest.raises(content.ContentError, match=re.escape(error)):
        content.blog(tmp_path)


def test_duplicate_slugs(tmp_path):
    _post(tmp_path, "2026-12-01-recap.md", "---\ntitle: a\n---\n")
    _post(tmp_path, "2027-12-01-recap.md", "---\ntitle: b\n---\n")
    with pytest.raises(content.ContentError, match="two posts named"):
        content.blog(tmp_path)


def test_blog_in_the_build(files):
    """The real content/blog/ builds (empty at launch is fine) and the blog page reads only these fields."""
    assert "blog.json" in files
    for p in files["blog.json"]["posts"]:
        assert set(p) == {"slug", "date", "title", "author", "summary"}
        assert set(files[f"blog/{p['slug']}.json"]) == {"slug", "date", "title", "author", "html"}
    js = (SITE / "js" / "blog.js").read_text(encoding="utf-8")
    assert set(re.findall(r"\bp\.(\w+)", js)) <= {"slug", "date", "title", "author", "summary", "html"}
