// The LOB Feed (Kasey, 2026-12-23): posts from data/feed.json (build/feed.py), newest first. The bot publishes every
// 15 minutes in game windows and each publish redeploys the site, so the page checks again every 2 minutes while it is
// visible and offers new posts in a bar instead of moving the page. GitHub Pages lets browsers cache files for 10
// minutes, so these fetches bypass the cache. Post text is set with textContent, never as HTML.

import { chrome, status } from "./common.js";

const POLL_MS = 2 * 60 * 1000;
const list = document.getElementById("posts");
const bar = document.getElementById("new-posts");
const olderBtn = document.getElementById("older");

let personas = {};
let months = [];
let monthsLoaded = new Set();
const shown = new Set();
const timeOf = new Map(); // post id -> time, to refresh the "5m" labels
let pending = [];

async function fresh(path) {
  const r = await fetch(`data/${path}?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`data/${path}: HTTP ${r.status}`);
  return r.json();
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function when(iso) {
  const t = new Date(iso);
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)}h`;
  const sameYear = t.getFullYear() === new Date().getFullYear();
  return t.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
}

function linkLabel(link) {
  if (!/^https:\/\//.test(link)) return `leagueofbrothers.com/${link.split(/[?#]/)[0].replace(/\.html$/, "")}`;
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return link;
  }
}

/** The post text: each tag's text ("@Handle", "#Team") becomes a link to its page, everything else a text node (never
 *  HTML). A tag matches only as a whole word, so "#Moose" isn't found inside "#MooseFans". */
function postText(p) {
  const para = el("p", "feed-text");
  const tags = new Map((p.tags || []).map((t) => [t.text, t.href]));
  if (!tags.size) {
    para.textContent = p.text;
    return para;
  }
  const keys = [...tags.keys()].sort((a, b) => b.length - a.length); // tag texts are [@#][A-Za-z0-9]+ only
  const re = new RegExp(`(${keys.join("|")})(?![A-Za-z0-9])`, "g");
  let at = 0;
  for (const m of p.text.matchAll(re)) {
    if (m.index > at) para.append(document.createTextNode(p.text.slice(at, m.index)));
    const a = el("a", "feed-tag", m[0]);
    a.href = tags.get(m[0]);
    para.append(a);
    at = m.index + m[0].length;
  }
  if (at < p.text.length) para.append(document.createTextNode(p.text.slice(at)));
  return para;
}

function card(p) {
  const who = personas[p.persona] || { name: p.persona, handle: p.persona, avatar: "" };
  timeOf.set(p.id, p.time);
  const li = el("li", "feed-post");
  li.id = `p-${p.id}`;
  const img = el("img", "feed-avatar");
  img.src = who.avatar;
  img.alt = "";
  img.width = 48;
  img.height = 48;
  img.loading = "lazy";
  const body = el("div", "feed-body");
  const head = el("div", "feed-meta");
  head.append(el("span", "feed-name", who.name), el("span", "feed-handle", `@${who.handle}`));
  const time = el("a", "feed-time", when(p.time));
  time.href = `#p-${p.id}`;
  time.title = new Date(p.time).toLocaleString();
  head.append(el("span", "feed-dot", "·"), time);
  body.append(head, postText(p));
  if (p.link) {
    const a = el("a", "feed-link");
    a.href = p.link;
    if (/^https:\/\//.test(p.link)) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    a.append(el("span", "feed-link-host", linkLabel(p.link)));
    if (p.via) a.append(el("span", "feed-via", `via ${p.via}`));
    body.append(a);
  } else if (p.via) {
    body.append(el("p", "feed-via", `via ${p.via}`));
  }
  li.append(img, body);
  return li;
}

function append(posts) {
  for (const p of posts) {
    if (shown.has(p.id)) continue;
    shown.add(p.id);
    list.append(card(p));
  }
}

function showPending() {
  const fresh = pending.filter((p) => !shown.has(p.id));
  bar.hidden = fresh.length === 0;
  bar.textContent = fresh.length === 1 ? "1 new post" : `${fresh.length} new posts`;
}

bar.addEventListener("click", () => {
  for (const p of [...pending].reverse()) {
    if (shown.has(p.id)) continue;
    shown.add(p.id);
    list.prepend(card(p));
  }
  pending = [];
  showPending();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

function updateOlder() {
  olderBtn.hidden = !months.some((m) => !monthsLoaded.has(m));
}

olderBtn.addEventListener("click", async () => {
  const next = months.find((m) => !monthsLoaded.has(m));
  if (!next) return;
  olderBtn.disabled = true;
  try {
    const data = await fresh(`feed/${next}.json`);
    monthsLoaded.add(next);
    append(data.posts);
  } catch {
    olderBtn.textContent = "Couldn't load older posts. Try again";
  } finally {
    olderBtn.disabled = false;
    updateOlder();
  }
});

async function poll() {
  if (document.hidden) return;
  try {
    const data = await fresh("feed.json");
    personas = data.personas;
    months = data.months;
    const newer = data.posts.filter((p) => !shown.has(p.id));
    if (newer.length) {
      pending = newer;
      showPending();
    }
    updateOlder();
  } catch {
    // a missed check is retried on the next one
  }
  for (const t of list.querySelectorAll(".feed-time")) {
    const id = t.getAttribute("href").slice(3);
    if (timeOf.has(id)) t.textContent = when(timeOf.get(id));
  }
}


async function main() {
  chrome();
  try {
    const data = await fresh("feed.json");
    personas = data.personas;
    months = data.months;
    append(data.posts);
    // feed.json holds the newest posts. If that is every post, nothing is older; otherwise the months newer than its
    // oldest post are complete and the rest load from the monthly archives.
    const oldest = data.posts.length ? data.posts[data.posts.length - 1].time.slice(0, 7) : "";
    monthsLoaded = new Set(data.total <= data.posts.length ? months : months.filter((m) => m > oldest));
    status("done");
    if (!data.posts.length) list.append(el("li", "feed-empty", "No posts yet."));
    updateOlder();
    if (location.hash.startsWith("#p-")) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.classList.add("feed-target");
        target.scrollIntoView({ block: "center" });
      }
    }
  } catch (e) {
    status("error", `Couldn't load the feed (${e.message}).`);
    return;
  }
  setInterval(poll, POLL_MS);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) poll();
  });
}

main();
