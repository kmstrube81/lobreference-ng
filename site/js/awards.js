// Shared pieces of the award pages (MVP, Owner of the Year): the All Winners / Year switch, places, 1st-place votes.
// The legacy award pages (data/raw/legacy/codepen/awards-mvp, awards-ooty) were copies of one script.

import { load } from "./data.js";
import { chrome, esc, param, setParams, status } from "./common.js";

export function ordinal(n) {
  const t = n % 100;
  return `${n}${t >= 11 && t <= 13 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"}`;
}

/** 1st-place votes: the 5-point votes (legacy getDetails counted `vote value == 5`). */
export const firsts = (a, name) => a.votes.filter((v) => v.nominee === name && v.vote_value === 5).length;

/** Vote points: whole numbers as-is, half votes (2024 MVP) to one decimal. */
export const pts = (n) => (Number.isInteger(n) ? n : n.toFixed(1));

/** Nominees by vote total (highest first) with their place; equal totals share a place. */
export function ranked(a) {
  const sorted = [...a.nominees].sort((x, y) => y.total - x.total);
  const out = [];
  sorted.forEach((n, i) => out.push({ ...n, place: i && sorted[i - 1].total === n.total ? out[i - 1].place : i + 1 }));
  return out;
}

/** Award badges grouped by award ("MVP (x2)" + the years), from a players/{id}.json `awards` list. */
export function badges(awards) {
  const by = {};
  for (const a of awards || []) (by[a.award] ||= []).push(a.season);
  return Object.entries(by)
    .map(([name, ys]) => `<div class="badge"><div class="award">${esc(name)}${ys.length > 1 ? ` (x${ys.length})` : ""}</div><div class="years">${ys.join(", ")}</div></div>`)
    .join("");
}

export const coNote = (a) => (a.winners.length > 1 ? `<p class="note">Co-winners: tied at ${pts(ranked(a)[0].total)} vote points.</p>` : "");

/**
 * Wire up an award page: loads awards.json, fills the Year select with the award's seasons, and draws either
 * `allView(rows)` or `seasonView(row)` (?year=). `prepare(rows)` loads anything else the views need first. With
 * `latest`, a page with no ?year= opens the newest season and the All button is ?year=all (the legacy Hall of Fame
 * page opened a class, not a list); `heading(year)` overrides the "<year> <title>" headline.
 */
export async function awardPage({ code, title, note, prepare, allView, seasonView, latest = false, heading = null }) {
  chrome();
  let rows;
  try {
    rows = (await load("awards.json")).filter((a) => a.award === code);
    await prepare(rows);
  } catch (err) {
    status("error", `Couldn't load the awards (${err.message}).`);
    return;
  }
  const newest = Math.max(...rows.map((a) => a.season));
  const draw = () => {
    const year = latest && !param("year") ? newest : Number(param("year"));
    const a = rows.find((x) => x.season === year);
    document.getElementById("all").setAttribute("aria-pressed", String(!a));
    document.getElementById("year").value = a ? String(year) : "";
    document.getElementById("headline").textContent = a ? (heading ? heading(year) : `${year} ${title}`) : title;
    document.getElementById("note").textContent = a ? "" : note;
    document.getElementById("view").innerHTML = a ? seasonView(a) : allView([...rows].sort((x, y) => y.season - x.season));
  };
  const sel = document.getElementById("year");
  sel.innerHTML += [...rows].sort((a, b) => b.season - a.season).map((a) => `<option value="${a.season}">${a.season}</option>`).join("");
  sel.addEventListener("change", () => {
    setParams({ year: sel.value || (latest ? "all" : null) });
    draw();
  });
  document.getElementById("all").addEventListener("click", () => {
    setParams({ year: latest ? "all" : null });
    draw();
  });
  document.getElementById("view").addEventListener("click", (e) => {
    const y = e.target.closest("[data-year]");
    if (!y) return;
    e.preventDefault();
    setParams({ year: y.dataset.year });
    draw();
    window.scrollTo(0, 0);
  });
  window.addEventListener("popstate", draw);
  draw();
  status("done");
}
