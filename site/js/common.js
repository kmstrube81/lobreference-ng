// Phase 4a: shared page chrome (header, nav, footer, season selector, loading/error state) and query-string routing
// (`?year=2024`, `?player=<id>`, `?team=BB`), replacing the hard-coded entry points (audit §7 bug 7).

import { index } from "./data.js";

// Nav, organised like the live site (Kasey, 2026-12-05): top-level tabs, then the Teams, Players, Beatermetrics and
// Awards groups. `also`: other pages that highlight a tab. The Teams group lists every franchise (from index.json).
const PAGES = [
  // Home: the old site's write-up (content/home.md; Phase 6 interim, a Markdown site generator later: PLAN row 8).
  { href: "home.html", label: "Home" },
  { href: "overview.html", label: "Overview" },
  { href: "transactions.html", label: "Draft/Trade Log" },
  { href: "standings.html", label: "Standings" },
  { href: "boxscores.html", label: "Box Scores" },
  { href: "playoffs.html", label: "Playoffs" },
  { label: "Teams", teams: true, items: [{ href: "team.html", label: "All Teams" }] },
  {
    label: "Players",
    items: [
      { href: "players.html", label: "Player Stats" },
      { href: "player.html", label: "Player Profiles" },
    ],
  },
  {
    label: "Beatermetrics",
    items: [
      { href: "queries.html", label: "Game Finder" },
      { href: "playerqueries.html", label: "Player Finder" },
    ],
  },
  {
    label: "Awards",
    items: [
      { href: "mvp.html", label: "MVP" },
      { href: "ooty.html", label: "Owner of the Year" },
      { href: "hof.html", label: "Hall of Fame" },
    ],
  },
  {
    // The old site's Media HQ (content/, build/content.py) and the blog (PLAN row 8).
    label: "Media HQ",
    items: [
      { href: "blog.html", label: "Blog" },
      { href: "gridiron.html", label: "The Gridiron Report Archives" },
      { href: "constitution.html", label: "League Constitution" },
      { href: "retort.html", label: "The Gridiron Retort" },
    ],
  },
];

/** Escape text for innerHTML. */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export function param(name) {
  return new URLSearchParams(location.search).get(name);
}

/** Update the query string without reloading (adds a history entry unless `replace`). Null/undefined removes. */
export function setParams(values, replace = false) {
  const q = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(values)) {
    if (v === null || v === undefined) q.delete(k);
    else q.set(k, v);
  }
  const url = `${location.pathname}${q.toString() ? `?${q}` : ""}`;
  history[replace ? "replaceState" : "pushState"](null, "", url);
}

const menuLink = (item, active) =>
  `<a class="menu-item${active ? " active" : ""}" href="${item.href}"${active ? ' aria-current="page"' : ""}>${esc(item.label)}</a>`;

/** Header (title + nav with dropdown groups) and footer around the page's <main>. */
export function chrome() {
  const here = location.pathname.split("/").pop() || "index.html";
  const on = (p) => p.href === here || (p.also || []).includes(here);
  const team = new URLSearchParams(location.search).get("team");
  const nav = PAGES.map((p, i) => {
    if (!p.items) return `<a class="tab${on(p) ? " active" : ""}" href="${p.href}">${esc(p.label)}</a>`;
    const active = p.items.some(on);
    const items = p.items.map((it) => menuLink(it, on(it) && !(p.teams && team))).join("");
    return `<div class="nav-group${active ? " active" : ""}" data-group="${i}">
      <button type="button" class="tab group-toggle" aria-expanded="false" aria-haspopup="true">${esc(p.label)}<span class="caret" aria-hidden="true">▾</span></button>
      <div class="menu"${p.teams ? ' data-teams=""' : ""}>${items}</div></div>`;
  }).join("");
  document.body.insertAdjacentHTML(
    "afterbegin",
    `<header class="site-header"><a class="brand" href="./">League of Brothers</a><nav class="tabs">${nav}</nav></header>
    <div class="banner" role="img" aria-label="League of Brothers banner"></div>`,
  );
  document.body.insertAdjacentHTML(
    "beforeend",
    `<footer class="site-footer">
      <p>Copyright ${new Date().getFullYear()} by Beatermetrics</p>
      <p><a href="https://www.freepik.com/free-vector/realistic-american-football-stadium_11807166.htm">Banner image in part by pikisuperstar</a> on Freepik</p>
    </footer>`,
  );
  wireMenus();
  // Teams group: one link per franchise, by current name.
  index()
    .then((idx) => {
      const menu = document.querySelector(".menu[data-teams]");
      const links = [...idx.franchises]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((f) => menuLink({ href: `team.html?team=${encodeURIComponent(f.franchise_id)}`, label: f.name }, here === "team.html" && team === f.franchise_id))
        .join("");
      menu.insertAdjacentHTML("beforeend", links);
    })
    .catch(() => {}); // the page reports its own load errors
}

/** Dropdowns open on click/tap (one at a time) and close on Escape or a click elsewhere. */
function wireMenus() {
  const groups = [...document.querySelectorAll(".nav-group")];
  const close = (except = null) => {
    for (const g of groups) if (g !== except) g.querySelector(".group-toggle").setAttribute("aria-expanded", "false");
  };
  for (const g of groups) {
    const btn = g.querySelector(".group-toggle");
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      close(g);
      const open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(open));
      // Open toward the side with room: right-align the menu if it would run off the right edge.
      const menu = g.querySelector(".menu");
      menu.classList.remove("flip");
      if (open && menu.getBoundingClientRect().right > document.documentElement.clientWidth) menu.classList.add("flip");
    });
  }
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".nav-group")) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
}

/** Logo + name for a franchise (index.json row; `name` is that season's team name). */
export function teamLabel(f, name, cls = "logo") {
  const logo = f && f.logo ? `<img class="${cls}" src="${esc(f.logo)}" alt="">` : "";
  return `${logo}<span class="team-name">${esc(name)}</span>`;
}

/** Show a loading message, an error, or nothing (status "done"). */
export function status(state, message = "") {
  const el = document.getElementById("status");
  el.hidden = state === "done";
  el.className = `status ${state}`;
  el.innerHTML = state === "done" ? "" : `<div class="spinner"></div><p>${esc(message)}</p>`;
}

/**
 * Fill <select id=...> with the seasons (newest first; `years` limits them, e.g. seasons with playoffs) and return the
 * selected year: `?year=` if valid, else the current season, else the newest listed. `onChange(year)` runs after the
 * query string is updated (and on browser back/forward). `reset` lists query keys that a user's season change clears
 * (e.g. a game id that belongs to the old season).
 */
export async function seasonSelector(id, onChange, { reset = [], years: only = null } = {}) {
  const idx = await index();
  const years = [...(only || idx.seasons)].sort((a, b) => b - a);
  const fallback = years.includes(idx.current_season) ? idx.current_season : years[0];
  const pick = () => (years.includes(Number(param("year"))) ? Number(param("year")) : fallback);
  const year = pick();
  const sel = document.getElementById(id);
  sel.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join("");
  sel.value = String(year);
  sel.addEventListener("change", () => {
    setParams({ year: sel.value, ...Object.fromEntries(reset.map((k) => [k, null])) });
    onChange(Number(sel.value));
  });
  window.addEventListener("popstate", () => {
    sel.value = String(pick());
    onChange(pick());
  });
  return year;
}
