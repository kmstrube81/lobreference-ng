"""Hand-written site content (content/, see content/README.md) -> page JSON (Phase 6 interim pages, Kasey 2026-12-16).

  pages/home.json, pages/constitution.json   {title, html} from content/<name>.md
  gridiron.json                              {issues: [{issue, season, week, label, headline, doc_id}]} from
                                             content/gridiron-report.csv, newest season first, each season in the old
                                             archive page's order (offseason issues newest first, then preseason, weeks)

The Markdown is a small subset (no dependency; PLAN row 8 brings a real generator): paragraphs, **bold**, *italic*,
[text](url), # headings, `1.` / `*` / `-` lists, a trailing two-space line break, and backslash escapes. Everything is
HTML-escaped first, so a content file can't inject markup; links may only be relative or http(s).
"""

from __future__ import annotations

import csv
import html
import re
from pathlib import Path

from ingest.common import ROOT

CONTENT = ROOT / "content"
PAGES = {"home": "League of Brothers", "constitution": "League Constitution"}
DOC_ID = re.compile(r"^[A-Za-z0-9_-]{20,}$")

_ESCAPE = re.compile(r"\\([\\`*_{}\[\]()#+\-.!$])")
_BOLD = re.compile(r"\*\*(.+?)\*\*")
_ITALIC = re.compile(r"(?<![*\w])[*_](?![*\s])(.+?)(?<![*\s])[*_](?![*\w])")
_LINK = re.compile(r"\[([^\]]+)\]\(([^)\s]+)\)")
_SAFE_URL = re.compile(r"^(?:https?://|[\w./?=&%#-]+$)")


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

    text = _LINK.sub(link, text)
    text = _BOLD.sub(r"<strong>\1</strong>", text)
    text = _ITALIC.sub(r"<em>\1</em>", text)
    return re.sub(r"\x00(\d+)\x00", lambda m: held[int(m.group(1))], text)


def markdown(text: str) -> str:
    """The subset above -> HTML: blocks are separated by blank lines; a list is consecutive `1.` / `*` / `-` lines."""
    out: list[str] = []
    para: list[str] = []
    items: list[str] = []
    kind = ""

    def flush() -> None:
        nonlocal kind
        if para:
            lines = [_inline(ln.rstrip()) + ("<br>" if ln.endswith("  ") and i < len(para) - 1 else "")
                     for i, ln in enumerate(para)]  # fmt: skip
            out.append("<p>" + "\n".join(lines) + "</p>")
            para.clear()
        if items:
            out.append(f"<{kind}>" + "".join(f"<li>{i}</li>" for i in items) + f"</{kind}>")
            items.clear()
            kind = ""

    for raw in text.splitlines():
        line = raw.rstrip("\n")
        if not line.strip():
            flush()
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


def build(content: Path = CONTENT) -> dict[str, object]:
    files: dict[str, object] = {}
    for name, title in PAGES.items():
        text = (content / f"{name}.md").read_text(encoding="utf-8")
        files[f"pages/{name}.json"] = {"title": title, "html": markdown(text)}
    files["gridiron.json"] = gridiron(content / "gridiron-report.csv")
    return files
