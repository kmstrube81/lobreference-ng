"""The LOB Feed (Kasey, 2026-12-23): posts from the bot's `feed` branch -> the Feed page's JSON and feed.xml.

The private lob-feed-bot repo writes every live post to posts.json on this repo's `feed` branch (one orphan commit,
replaced on each publish) and then asks for a deploy (repository_dispatch `feed`). deploy.yml unpacks that branch into
build/out/feed/ before `make build`; with no branch (a local build, or before the first post) the feed is empty.

  data/feed.json            {personas{id: {name, handle, avatar, bio}}, posts[] (newest 200), months[], total, updated}
  data/feed/<YYYY-MM>.json  {month, posts[]}: every month's posts, for the page's "Older posts" button
  feed.xml                  RSS 2.0, the newest 50 posts (written at the dist root, next to feed.html)

A post is {id, time, persona, text, link?, via?, kind, tags?}. Each one is checked again here, so a bad push to the
branch can't put anything odd on the site: a known persona (content/feed/personas.yml), plain text of at most 500
characters, an https link or a link to a site page, an id and a UTC time in the expected form, and tags that are
"@Handle"/"#Team" words in the text linking to a player or team page. A post that fails is dropped with a line in the
build log (its id only); the rest still publish. The page shows text as text nodes and tag links, never as HTML.
"""

from __future__ import annotations

import json
import re
from datetime import UTC, datetime
from email.utils import format_datetime
from pathlib import Path
from xml.sax.saxutils import escape

import yaml

from ingest.common import ROOT

FEED_DIR = ROOT / "build" / "out" / "feed"
PERSONAS = ROOT / "content" / "feed" / "personas.yml"
SITE = ROOT / "site"
SITE_URL = "https://www.leagueofbrothers.com/"
LATEST = 200  # posts in data/feed.json
RSS_ITEMS = 50
MAX_TEXT = 500

_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")
_TIME = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")
_SITE_LINK = re.compile(r"^[a-z]+\.html(?:\?[\w.=&%-]*)?(?:#[\w-]*)?$")
_HTTPS = re.compile(r"^https://[^\s\"'<>]+$")
_CONTROL = re.compile(r"[\x00-\x08\x0b-\x1f\x7f]")
# Tags (optional): "@Handle" for a player, linked to his profile, and "#Team" for a franchise, linked to its team
# page. feed.html turns each tag's text in the post into that link; everything else stays plain text.
MAX_TAGS = 12
_TAG_TEXT = re.compile(r"^[@#][A-Za-z0-9]{1,40}$")
_TAG_HREF = re.compile(r"^(?:player\.html\?player=[a-z0-9-]+|team\.html\?team=[A-Za-z0-9]+)$")


class FeedError(ValueError):
    pass


def personas(path: Path = PERSONAS) -> dict[str, dict]:
    data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    out = {}
    for pid, p in data.items():
        if not _ID.match(str(pid)):
            raise FeedError(f"personas.yml: bad id {pid!r}")
        for key in ("name", "handle", "avatar", "bio"):
            if not isinstance(p.get(key), str) or not p[key].strip():
                raise FeedError(f"personas.yml: {pid} needs a {key}")
        if not (SITE / p["avatar"]).is_file():
            raise FeedError(f"personas.yml: {pid}'s avatar {p['avatar']} is not in site/")
        out[pid] = {k: p[k] for k in ("name", "handle", "avatar", "bio")}
    return out


def problem(post: object, known: dict[str, dict]) -> str | None:
    """Why a post can't be shown, or None if it's fine."""
    if not isinstance(post, dict):
        return "not an object"
    if not isinstance(post.get("id"), str) or not _ID.match(post["id"]):
        return "bad id"
    if not isinstance(post.get("time"), str) or not _TIME.match(post["time"]):
        return "bad time"
    if post.get("persona") not in known:
        return "unknown persona"
    text = post.get("text")
    if not isinstance(text, str) or not text.strip() or len(text) > MAX_TEXT or _CONTROL.search(text):
        return "bad text"
    if not isinstance(post.get("kind"), str) or not _ID.match(post["kind"]):
        return "bad kind"
    link = post.get("link")
    if link is not None and not (isinstance(link, str) and (_HTTPS.match(link) or _SITE_LINK.match(link))):
        return "bad link"
    tags = post.get("tags")
    if tags is not None:
        if not isinstance(tags, list) or len(tags) > MAX_TAGS:
            return "bad tags"
        for t in tags:
            ok = isinstance(t, dict) and isinstance(t.get("text"), str) and isinstance(t.get("href"), str)
            if not (ok and _TAG_TEXT.match(t["text"]) and _TAG_HREF.match(t["href"]) and t["text"] in text):
                return "bad tags"
    via = post.get("via")
    if via is not None and not (isinstance(via, str) and 0 < len(via) <= 80 and not _CONTROL.search(via)):
        return "bad via"
    return None


def _clean(post: dict) -> dict:
    out = {k: post.get(k) for k in ("id", "time", "persona", "text", "link", "via", "kind")}
    if post.get("tags"):
        out["tags"] = [{"text": t["text"], "href": t["href"]} for t in post["tags"]]
    return out


def load_posts(feed_dir: Path, known: dict[str, dict]) -> list[dict]:
    path = feed_dir / "posts.json"
    if not path.is_file():
        return []
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, list):
        raise FeedError("posts.json must be a list")
    posts, seen = [], set()
    for post in raw:
        why = problem(post, known)
        if why is None and post["id"] in seen:
            why = "duplicate id"
        if why:
            pid = post.get("id") if isinstance(post, dict) and isinstance(post.get("id"), str) else "?"
            print(f"feed: dropped post {pid[:64]!r}: {why}")
            continue
        seen.add(post["id"])
        posts.append(_clean(post))
    return sorted(posts, key=lambda p: (p["time"], p["id"]), reverse=True)


def _absolute(link: str) -> str:
    return link if link.startswith("https://") else SITE_URL + link


def rss(posts: list[dict], known: dict[str, dict]) -> str:
    def when(p: dict) -> str:
        return format_datetime(datetime.strptime(p["time"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC), usegmt=True)

    items = []
    for p in posts[:RSS_ITEMS]:
        name = known[p["persona"]]["name"]
        short = p["text"] if len(p["text"]) <= 80 else p["text"][:79].rstrip() + "…"
        body = p["text"]
        if p["via"]:
            body += f" (via {p['via']})"
        if p["link"]:
            body += f" {_absolute(p['link'])}"
        permalink = f"{SITE_URL}feed#p-{p['id']}"
        items.append(
            "<item>"
            f"<title>{escape(f'{name}: {short}')}</title>"
            f"<link>{escape(permalink)}</link>"
            f'<guid isPermaLink="true">{escape(permalink)}</guid>'
            f"<pubDate>{when(p)}</pubDate>"
            f"<dc:creator>{escape(name)}</dc:creator>"
            f"<description>{escape(body)}</description>"
            "</item>"
        )
    updated = f"<lastBuildDate>{when(posts[0])}</lastBuildDate>" if posts else ""
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">'
        "<channel>"
        "<title>LOB Feed</title>"
        f"<link>{SITE_URL}feed</link>"
        f'<atom:link href="{SITE_URL}feed.xml" rel="self" type="application/rss+xml"/>'
        "<description>League of Brothers news, scores and stats from parody accounts written with AI.</description>"
        "<language>en-us</language>"
        f"{updated}{''.join(items)}"
        "</channel></rss>\n"
    )


def build(feed_dir: Path = FEED_DIR, personas_path: Path = PERSONAS) -> tuple[dict[str, object], str]:
    """(data files keyed by path under data/, the feed.xml text)."""
    known = personas(personas_path)
    posts = load_posts(feed_dir, known)
    by_month: dict[str, list[dict]] = {}
    for p in posts:
        by_month.setdefault(p["time"][:7], []).append(p)
    files: dict[str, object] = {
        "feed.json": {
            "personas": known,
            "posts": posts[:LATEST],
            "months": sorted(by_month, reverse=True),
            "total": len(posts),
            "updated": posts[0]["time"] if posts else None,
        }
    }
    for month, items in by_month.items():
        files[f"feed/{month}.json"] = {"month": month, "posts": items}
    return files, rss(posts, known)
