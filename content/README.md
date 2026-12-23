# Site content (hand-written, edited on GitHub)

The site's written pages, as opposed to league data (`data/`, generated). `make build` turns each file into page JSON
(`build/content.py`); edit a file on GitHub (the pencil icon), commit, and the site updates when it's merged.

| File | Page | Source |
|---|---|---|
| `home.md` | Home (`home.html`) | the old Google Site's home page text (2026-12-16); its "visit the … page" sentences link to the new pages |

**Markdown** (`.md`): paragraphs, `**bold**`, `*italic*`, `[links](page.html)`, `![images](assets/img/x.jpg)`, `#`
headings, `1.` and `*` lists, `>` quotes, `| tables |`, `---` for a line across, and a line ending in two spaces for a
line break. Nothing else: no HTML (it is shown as text). A backslash shows a character as itself (`\*`, `\|`). An image
is a picture under `site/assets/` (the check fails if it isn't there) or an `https://` address.

Kasey, 2026-12-23: Media HQ (the Gridiron Report and Retort archives, the Constitution page and the blog) was removed
from the site and is managed offline, since the issues name owners.
