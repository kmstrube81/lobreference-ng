"""build/content.py: the Home page from content/home.md, and the Markdown subset it uses."""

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
        ("**Preamble**  \nWe the members", "<p><strong>Preamble</strong><br>\nWe the members</p>"),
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


def test_home_links_go_to_real_pages(files):
    html = files["pages/home.json"]["html"]
    links = re.findall(r'href="([^"]+)"', html)
    assert {"players.html", "standings.html", "hof.html"} <= set(links)
    assert all((SITE / link).is_file() for link in links), links


def test_local_images_must_exist():
    logo = next((SITE / "assets").rglob("*.png")).relative_to(SITE).as_posix()
    assert f'src="{logo}"' in content.markdown(f"![logo]({logo})")
    with pytest.raises(content.ContentError, match="upload it to site/assets/img/missing.jpg"):
        content.markdown("![x](assets/img/missing.jpg)")
