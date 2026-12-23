"""Hand-written site content (content/, see content/README.md) -> page JSON (Phase 6 interim pages, Kasey 2026-12-16).

  pages/home.json, pages/constitution.json   {title, html} from content/<name>.md
  gridiron.json                              {issues: [{issue, season, week, label, headline, doc_id}]} from
                                             content/gridiron-report.csv, newest season first, each season in the old
                                             archive page's order (offseason issues newest first, then preseason, weeks)
  blog.json                                  {posts: [{slug, date, title, author, summary}]}, newest first, from
                                             content/blog/YYYY-MM-DD-<slug>.md (Media HQ blog, PLAN row 8)
  blog/<slug>.json                           {slug, date, title, author, html}

The Markdown is a subset with no dependency (Kasey, 2026-12-23: extend this rather than add a generator): paragraphs,
**bold**, *italic*, [text](url), ![alt](image), # headings, `1.` / `*` / `-` lists, > quotes, | tables |, a `---` rule,
a trailing two-space line break, and backslash escapes. Everything is HTML-escaped first, so a content file can't
inject markup; links may only be relative or http(s), images only https or a file under site/assets/ (checked).
"""

from __future__ import annotations

import csv
import html
import re
from datetime import date
from pathlib import Path

from ingest.common import ROOT

CONTENT = ROOT / "content"
SITE = ROOT / "site"
POST_FILE = re.compile(r"^(\d{4}-\d{2}-\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$")
FRONT = re.compile(r"\A---\n(.*?)\n---\n", re.S)
SUMMARY_CHARS = 220
PAGES = {"home": "League of Brothers", "constitution": "League Constitution"}
DOC_ID = re.compile(r"^[A-Za-z0-9_-]{20,}$")

_ESCAPE = re.compile(r"\\([\\`*_{}\[\]()#+\-.!$|>])")
_BOLD = re.compile(r"\*\*(.+?)\*\*")
_ITALIC = re.compile(r"(?<![*\w])[*_](?![*\s])(.+?)(?<![*\s])[*_](?![*\w])")
_IMAGE = re.compile(r"!\[([^\]]*)\]\(([^)\s]+)\)")
_LINK = re.compile(r"\[([^\]]+)\]\(([^)\s]+)\)")
_SAFE_URL = re.compile(r"^(?:https?://|[\w./?=&%#-]+$)")
_SAFE_IMAGE = re.compile(r"^(?:https://\S+|assets/[\w./-]+)$")
_RULE = re.compile(r"^\s*([-*_])(?:\s*\1){2,}\s*$")
_TABLE_SEP = re.compile(r"^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$")


class ContentError(ValueError):
    pass


def _inline(text: str) -> str:
    """One line of Markdown -> HTML. Escapes become placeholders so `\\*` never starts emphasis."""
    held: list[str] = []

    def hold(s: str) -> str:
        held.append(s)
        return f"\x00{len(held) - 1}\x00"

    text = _ESCAPE.sub(lambda m: hold(html.escape(m.group(1))), text)
    text = html.escape(text, quote=False)

    def link(m: re.Match) -> str:
        url = html.unescape(m.group(2))
        if not _SAFE_URL.match(url) or url.lower().startswith("javascript:"):
            return m.group(0)
        return hold(f'<a href="{html.escape(url)}">') + m.group(1) + hold("</a>")

    def image(m: re.Match) -> str:
        src = html.unescape(m.group(2))
        if not _SAFE_IMAGE.match(src) or ".." in src:
            return hold(m.group(0))  # shown as typed (held, so the link pattern can't take its [alt](url) part)
        if not src.startswith("https://") and not (SITE / src).is_file():
            raise ContentError(f"image {src!r} not found: upload it to site/{src}")
        return hold(f'<img src="{html.escape(src)}" alt="{m.group(1)}" loading="lazy">')

    text = _IMAGE.sub(image, text)
    text = _LINK.sub(link, text)
    text = _BOLD.sub(r"<strong>\1</strong>", text)
    text = _ITALIC.sub(r"<em>\1</em>", text)
    return re.sub(r"\x00(\d+)\x00", lambda m: held[int(m.group(1))], text)


def _cells(line: str) -> list[str]:
    line = line.strip()
    line = line[1:] if line.startswith("|") else line
    line = line[:-1] if line.endswith("|") and not line.endswith("\\|") else line
    return [c.strip() for c in re.split(r"(?<!\\)\|", line)]


def _table(rows: list[str]) -> str:
    head, body = _cells(rows[0]), [_cells(r) for r in rows[2:]]
    th = "".join(f"<th>{_inline(c)}</th>" for c in head)
    trs = "".join("<tr>" + "".join(f"<td>{_inline(c)}</td>" for c in r) + "</tr>" for r in body)
    return f'<div class="table-wrap"><table><thead><tr>{th}</tr></thead><tbody>{trs}</tbody></table></div>'


def markdown(text: str) -> str:
    """The subset above -> HTML: blocks are separated by blank lines; a list is consecutive `1.` / `*` / `-` lines;
    a table is a `| a | b |` header, a `|---|---|` line and its rows; a quote is consecutive `>` lines."""
    out: list[str] = []
    para: list[str] = []
    items: list[str] = []
    quote: list[str] = []
    table: list[str] = []
    kind = ""

    def flush() -> None:
        nonlocal kind
        if quote:
            out.append("<blockquote>" + markdown("\n".join(quote)) + "</blockquote>")
            quote.clear()
        if table:
            out.append(_table(table))
            table.clear()
        if para:
            lines = [_inline(ln.rstrip()) + ("<br>" if ln.endswith("  ") and i < len(para) - 1 else "")
                     for i, ln in enumerate(para)]  # fmt: skip
            out.append("<p>" + "\n".join(lines) + "</p>")
            para.clear()
        if items:
            out.append(f"<{kind}>" + "".join(f"<li>{i}</li>" for i in items) + f"</{kind}>")
            items.clear()
            kind = ""

    lines = text.splitlines()
    for n, raw in enumerate(lines):
        line = raw.rstrip("\n")
        if not line.strip():
            flush()
            continue
        if table:
            if line.lstrip().startswith("|"):
                table.append(line)
                continue
            flush()
        nxt = lines[n + 1] if n + 1 < len(lines) else ""
        if line.lstrip().startswith("|") and _TABLE_SEP.match(nxt) and "-" in nxt:
            flush()
            table.append(line)
            continue
        quoted = re.match(r"^\s*>\s?(.*)$", line)
        if quoted:
            if not quote:
                flush()
            quote.append(quoted.group(1))
            continue
        if quote:
            flush()
        if _RULE.match(line) and not para:
            flush()
            out.append("<hr>")
            continue
        heading = re.match(r"^(#{1,4})\s+(.*)$", line)
        listed = re.match(r"^\s*(\d+\.|[*-])\s+(.*)$", line)
        if heading:
            flush()
            level = len(heading.group(1)) + 1  # the page title is the h1
            out.append(f"<h{level}>{_inline(heading.group(2).strip())}</h{level}>")
        elif listed:
            want = "ol" if listed.group(1)[0].isdigit() else "ul"
            if para or (items and kind != want):
                flush()
            kind = want
            items.append(_inline(listed.group(2).rstrip()))
        elif items:  # a continuation line of the last item
            items[-1] += " " + _inline(line.strip())
        else:
            para.append(line)
    flush()
    return "\n".join(out)


def _week_label(week: str) -> str:
    n = float(week)
    if n < 0:
        return f"Offseason #{int(-n)}"
    return "Preseason" if n == 0 else f"Week {week}"


def _week_order(week: str) -> tuple:
    n = float(week)
    return (0, -n) if n < 0 else (1, n)  # old page: offseason issues newest (-1) first, then preseason, weeks


def gridiron(path: Path) -> dict:
    issues = []
    with path.open(encoding="utf-8", newline="") as fh:
        for r in csv.DictReader(fh):
            if not DOC_ID.match(r["id"]):
                raise ValueError(f"{path.name}: issue {r['issue']} has no Google Doc id: {r['id']!r}")
            headline = " ".join(r["headline"].split())
            issues.append({"issue": int(r["issue"]), "season": int(r["year"]), "week": r["week"],
                           "label": _week_label(r["week"]), "headline": headline, "doc_id": r["id"]})  # fmt: skip
    issues.sort(key=lambda i: (-i["season"], _week_order(i["week"]), i["issue"]))
    for i in issues:
        del i["week"]
    return {"issues": issues}


def _summary(html_text: str) -> str:
    """The first paragraph as plain text, cut at a word near SUMMARY_CHARS."""
    m = re.search(r"<p>(.*?)</p>", html_text, re.S)
    text = " ".join(html.unescape(re.sub(r"<[^>]+>", "", m.group(1))).split()) if m else ""
    if len(text) <= SUMMARY_CHARS:
        return text
    return text[:SUMMARY_CHARS].rsplit(" ", 1)[0].rstrip(",;:") + "…"


def post(path: Path) -> dict:
    """content/blog/YYYY-MM-DD-<slug>.md -> {slug, date, title, author, html}. The file starts with a header:
    `---`, `title: …`, optionally `author: …`, `---`."""
    m = POST_FILE.match(path.name)
    if not m:
        raise ContentError(f"blog/{path.name}: name it YYYY-MM-DD-some-title.md (lowercase, dashes)")
    try:
        date.fromisoformat(m.group(1))
    except ValueError as e:
        raise ContentError(f"blog/{path.name}: {m.group(1)} isn't a date") from e
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    front = FRONT.match(text)
    if not front:
        raise ContentError(f"blog/{path.name}: start with a header: ---, title: ..., author: ..., ---")
    meta = {}
    for line in front.group(1).splitlines():
        key, sep, value = line.partition(":")
        if not sep or key.strip().lower() not in ("title", "author"):
            raise ContentError(f"blog/{path.name}: header line {line!r}: only title: and author: are allowed")
        meta[key.strip().lower()] = value.strip()
    if not meta.get("title"):
        raise ContentError(f"blog/{path.name}: the header needs a title:")
    try:
        body = markdown(text[front.end() :])
    except ContentError as e:
        raise ContentError(f"blog/{path.name}: {e}") from e
    return {"slug": m.group(2), "date": m.group(1), "title": meta["title"], "author": meta.get("author") or None,
            "html": body}  # fmt: skip


def blog(folder: Path) -> dict[str, object]:
    posts = sorted((post(p) for p in folder.glob("*.md") if p.name != "README.md"), key=lambda p: p["date"],
                   reverse=True)  # fmt: skip
    slugs = [p["slug"] for p in posts]
    if dupes := sorted({s for s in slugs if slugs.count(s) > 1}):
        raise ContentError(f"blog: two posts named {dupes}: change the title part of one file name")
    files: dict[str, object] = {f"blog/{p['slug']}.json": p for p in posts}
    listed = [{k: p[k] for k in ("slug", "date", "title", "author")} | {"summary": _summary(p["html"])} for p in posts]
    files["blog.json"] = {"posts": listed}
    return files


def build(content: Path = CONTENT) -> dict[str, object]:
    files: dict[str, object] = {}
    for name, title in PAGES.items():
        text = (content / f"{name}.md").read_text(encoding="utf-8")
        files[f"pages/{name}.json"] = {"title": title, "html": markdown(text)}
    files["gridiron.json"] = gridiron(content / "gridiron-report.csv")
    files.update(blog(content / "blog"))
    return files
