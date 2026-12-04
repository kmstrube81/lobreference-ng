// Standings page (port of the legacy CodePen standings page, data/raw/legacy/codepen/standings/src/script.js).
//
// Kept from the legacy page:
// - Season selector, newest season by default (script.js:27 getMaxIndex).
// - Two views: "Division Standings" (a table per division: Rank, Team, Record, Div Record, PF, PA; script.js:92-112)
//   and "Full/Final Standings" (Rank, Team, Record, PF, PA, Div, Home, Road; script.js:81-87). The second tab says
//   "Final Standings" once the regular season is complete (script.js:66, 206).
// - Team name with logo and short code; PF/PA are starter points without the home bonus (the legacy `pointsfor`).
// - Narrow screens shorten "Points For/Against" to PF/PA and hide Div/Home/Road (style.css @media 430px).
// Changed:
// - The full table is in playoff-seed order (recorded seeds, or the Constitution tiebreaker when computed), and each
//   division in division_rank order (= the recorded seeds); the legacy tab ignored Amendment 5 (docs/decisions.md §3).
// - Team names are the names used that season. Year and view live in the query string (?year=2024&view=full).
// - A season in progress says which week it runs through.

import { franchises, season } from "./data.js";
import { chrome, esc, param, seasonSelector, setParams, status } from "./common.js";

const VIEWS = ["division", "full"];

function record(w, l) {
  return w === null || w === undefined ? "—" : `${w}-${l}`;
}

function teamCell(row, names, teams) {
  const f = teams[row.franchise_id] || {};
  const logo = f.logo ? `<img class="logo" src="${esc(f.logo)}" alt="">` : "";
  return `<td class="name"><a class="player-link" href="team.html?team=${encodeURIComponent(row.franchise_id)}"><span>${logo}${esc(names[row.franchise_id])}<span class="short">${esc(row.franchise_id)}</span></span></a></td>`;
}

const PF = '<span class="long">Points For</span><span class="abbr">PF</span>';
const PA = '<span class="long">Points Against</span><span class="abbr">PA</span>';

function divisionTable(title, rows, names, teams, hasDivisions) {
  const head = `<tr class="hed1"><th colspan="${hasDivisions ? 6 : 5}">${esc(title)}</th></tr>
    <tr class="hed2"><th class="rank">Rank</th><th class="name">Team Name</th><th>Record</th>
    ${hasDivisions ? '<th class="opt">Div Record</th>' : ""}<th>${PF}</th><th>${PA}</th></tr>`;
  const body = rows
    .map(
      (r, i) => `<tr><td class="rank">${i + 1}</td>${teamCell(r, names, teams)}<td>${record(r.wins, r.losses)}</td>
      ${hasDivisions ? `<td class="opt">${record(r.div_wins, r.div_losses)}</td>` : ""}<td>${r.pf_raw}</td><td>${r.pa_raw}</td></tr>`,
    )
    .join("");
  return `<table class="stat-table"><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

function fullTable(title, rows, names, teams, hasDivisions) {
  const head = `<tr class="hed1"><th colspan="8">${esc(title)}</th></tr>
    <tr class="hed2"><th class="rank">Rank</th><th class="name">Team Name</th><th>Record</th><th>${PF}</th><th>${PA}</th>
    <th class="opt">Div Record</th><th class="opt">Home Record</th><th class="opt">Road Record</th></tr>`;
  const body = rows
    .map(
      (r) => `<tr><td class="rank">${r.seed}</td>${teamCell(r, names, teams)}<td>${record(r.wins, r.losses)}</td>
      <td>${r.pf_raw}</td><td>${r.pa_raw}</td>
      <td class="opt">${hasDivisions ? record(r.div_wins, r.div_losses) : "—"}</td>
      <td class="opt">${record(r.home_wins, r.home_losses)}</td><td class="opt">${record(r.away_wins, r.away_losses)}</td></tr>`,
    )
    .join("");
  return `<table class="stat-table"><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

let renderId = 0;

async function render(year) {
  const mine = ++renderId;
  const out = document.getElementById("tables");
  out.innerHTML = "";
  status("loading", "Loading standings…");
  let s, teams;
  try {
    [s, teams] = await Promise.all([season(year), franchises()]);
  } catch (err) {
    status("error", `Couldn't load the ${year} standings (${err.message}).`);
    return;
  }
  if (mine !== renderId) return; // a newer selection is already rendering

  const view = VIEWS.includes(param("view")) ? param("view") : "division";
  const names = Object.fromEntries(s.teams.map((t) => [t.franchise_id, t.team_name]));
  const division = Object.fromEntries(s.teams.map((t) => [t.franchise_id, t.division]));
  const hasDivisions = Boolean(s.divisions.a || s.divisions.b);
  const fullLabel = s.complete ? "Final Standings" : "Full Standings";

  document.getElementById("headline").textContent = `${year} Standings`;
  document.getElementById("full-tab").textContent = fullLabel;
  for (const b of document.querySelectorAll("[data-view]")) b.setAttribute("aria-pressed", String(b.dataset.view === view));
  const last = s.weeks_played.length ? Math.max(...s.weeks_played) : null;
  document.getElementById("note").textContent = s.complete
    ? ""
    : last
      ? `Season in progress: through week ${last}. Ranks are the playoff seeds if the season ended today.`
      : "Season not started.";

  if (view === "full") {
    out.innerHTML = `<div class="full">${fullTable(fullLabel, s.standings, names, teams, hasDivisions)}</div>`;
  } else if (!hasDivisions) {
    out.innerHTML = `<div class="full">${divisionTable("League", s.standings, names, teams, false)}</div>`;
  } else {
    out.innerHTML = ["a", "b"]
      .map((d) => {
        const rows = s.standings.filter((r) => division[r.franchise_id] === d).sort((x, y) => x.division_rank - y.division_rank);
        return `<div class="division">${divisionTable(`${s.divisions[d]} Division`, rows, names, teams, true)}</div>`;
      })
      .join("");
  }
  status("done");
}

async function main() {
  chrome();
  let year;
  try {
    year = await seasonSelector("year", render);
  } catch (err) {
    status("error", `Couldn't load the season list (${err.message}).`);
    return;
  }
  for (const b of document.querySelectorAll("[data-view]")) {
    b.addEventListener("click", () => {
      setParams({ view: b.dataset.view === "division" ? null : b.dataset.view });
      render(Number(document.getElementById("year").value));
    });
  }
  render(year);
}

main();
