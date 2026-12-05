// Phase 4a: shared page chrome (header, nav, footer, season selector, loading/error state) and query-string routing
// (`?year=2024`, `?player=<id>`, `?team=BB`), replacing the hard-coded entry points (audit §7 bug 7).

import { index } from "./data.js";

// Pages appear here as they are ported (PLAN Phase 4b). `also`: other pages that highlight this tab.
const PAGES = [
  { href: "overview.html", label: "Overview" },
  { href: "standings.html", label: "Standings" },
  { href: "boxscores.html", label: "Box Scores" },
  { href: "playoffs.html", label: "Playoffs" },
  { href: "players.html", label: "Players", also: ["player.html"] },
  { href: "team.html", label: "Teams" },
  { href: "transactions.html", label: "Transactions" },
  { href: "queries.html", label: "Game Finder" },
  { href: "playerqueries.html", label: "Player Finder" },
  { href: "mvp.html", label: "MVP" },
  { href: "ooty.html", label: "Owner of the Year" },
  { href: "hof.html", label: "Hall of Fame" },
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

/** Header (title + nav) and footer around the page's <main>. */
export function chrome() {
  const here = location.pathname.split("/").pop() || "index.html";
  const on = (p) => p.href === here || (p.also || []).includes(here);
  const nav = PAGES.map((p) => `<a class="tab${on(p) ? " active" : ""}" href="${p.href}">${esc(p.label)}</a>`).join("");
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
