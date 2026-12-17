# Site content (hand-written, edited on GitHub)

The site's written pages, as opposed to league data (`data/`, generated). `make build` turns each file into page JSON
(`build/content.py`); edit a file on GitHub (the pencil icon), commit, and the site updates when it's merged.

| File | Page | Source |
|---|---|---|
| `home.md` | Home (`home.html`) | the old Google Site's home page text (2026-12-16); its "visit the … page" sentences link to the new pages |
| `constitution.md` | Media HQ > League Constitution (`constitution.html`) | `data/raw/drive/markdown/League of the Brothers Constitution.md` (the Drive export); amend it here |
| `gridiron-report.csv` | Media HQ > The Gridiron Report Archives (`gridiron.html`) | the "Gridiron Report" Google Sheet the old archive page read (exported 2026-12-16): one row per issue |

**Markdown** (`.md`): paragraphs, `**bold**`, `*italic*`, `[links](page.html)`, `#` headings, `1.` and `*` lists, and a
line ending in two spaces for a line break. Nothing else: no HTML (it is shown as text).

**Gridiron Report** (`gridiron-report.csv`): `issue,week,year,headline,id`. `week` is `0` for the preseason, a negative
number for an offseason issue (`-1` = Offseason #1), otherwise the week (`7.1` is allowed); `id` is the Google Doc's id
(the long part of its link). The doc must stay shared "anyone with the link", since the page shows it from Drive.

Interim pages (Kasey, 2026-12-16): these replace the old site's Home and Media HQ until PLAN row 8 (a Markdown site
generator and the Media HQ blog).
