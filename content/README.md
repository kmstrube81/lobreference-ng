# Site content (hand-written, edited on GitHub)

The site's written pages, as opposed to league data (`data/`, generated). `make build` turns each file into page JSON
(`build/content.py`); edit a file on GitHub (the pencil icon), commit, and the site updates when it's merged.

| File | Page | Source |
|---|---|---|
| `home.md` | Home (`home.html`) | the old Google Site's home page text (2026-12-16); its "visit the … page" sentences link to the new pages |
| `constitution.md` | Media HQ > League Constitution (`constitution.html`) | `data/raw/drive/markdown/League of the Brothers Constitution.md` (the Drive export); amend it here |
| `blog/*.md` | Media HQ > Blog (`blog.html`) | one file per post, `YYYY-MM-DD-title.md`; how to post: `blog/README.md` |
| `gridiron-report.csv` | Media HQ > The Gridiron Report Archives (`gridiron.html`) | the "Gridiron Report" Google Sheet the old archive page read (exported 2026-12-16): one row per issue |

**Markdown** (`.md`): paragraphs, `**bold**`, `*italic*`, `[links](page.html)`, `![images](assets/blog/x.jpg)`, `#`
headings, `1.` and `*` lists, `>` quotes, `| tables |`, `---` for a line across, and a line ending in two spaces for a
line break. Nothing else: no HTML (it is shown as text). A backslash shows a character as itself (`\*`, `\|`).

**Gridiron Report** (`gridiron-report.csv`): `issue,week,year,headline,id`. `week` is `0` for the preseason, a negative
number for an offseason issue (`-1` = Offseason #1), otherwise the week (`7.1` is allowed); `id` is the Google Doc's id
(the long part of its link). The doc must stay shared "anyone with the link", since the page shows it from Drive.

Kasey, 2026-12-16: these replaced the old site's Home and Media HQ. Kasey, 2026-12-23 (PLAN row 8): the blog uses the
same built-in Markdown, extended, rather than a site generator (no new dependency).
