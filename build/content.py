"""Hand-written site content (content/, see content/README.md) -> page JSON.

  pages/home.json   {title, html} from content/home.md

Kasey, 2026-12-23: the Media HQ pages (Gridiron Report, Retort, Constitution, blog) were removed; Media HQ is managed
offline.

The Markdown is a subset with no dependency (Kasey, 2026-12-23: extend this rather than add a generator): paragraphs,
**bold**, *italic*, [text](url), ![alt](image), # headings, `1.` / `*` / `-` lists, > quotes, | tables |, a `---` rule,
a trailing two-space line break, and backslash escapes. Everything is HTML-escaped first, so a content file can't
inject markup; links may only be relative or http(s), images only https or a file under site/assets/ (checked).
"""

from __future__ import annotations

import html
import re
from pathlib import Path

from ingest.common import ROOT

CONTENT = ROOT / "content"
SITE = ROOT / "site"
PAGES = {"home": "League of Brothers"}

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


def build(content: Path = CONTENT) -> dict[str, object]:
    files: dict[str, object] = {}
    for name, title in PAGES.items():
        text = (content / f"{name}.md").read_text(encoding="utf-8")
        files[f"pages/{name}.json"] = {"title": title, "html": markdown(text)}
    return files
