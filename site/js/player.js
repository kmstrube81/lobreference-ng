// Player profile page (port of data/raw/legacy/codepen/playerprofile/src/script.js).
//
// Kept from the legacy page:
// - Headshot, "POS, Name", the franchises he started for, and a player picker (script.js:663 insertPlayers).
// - Award badges grouped by award: "MVP (x4)" with the years (script.js:536).
// - Career box: Total Points, Rank (Pos), W/L Record (his team's record in his regular-season starts) (script.js:571).
// - Personal Bests: highest, lowest and first regular-season score, each with week, year and the matchup, his team
//   in bold (script.js:588).
// - Season-by-season stats (Points, Starts, Avg, Rank, PosRank) and per-franchise stats (script.js:741 insertTable).
// Changed / fixed:
// - Opens the player in ?player=<id> (the legacy embed always opened Aaron Rodgers, audit §7 bug 7); with no player,
//   the all-time regular-season points leader.
// - One page load (players/<id>.json) instead of several sheet queries.
// - Regular Season / Postseason / Championship switch for the stat tables (the legacy profile showed regular season).
// - The season table lists the team(s) he started for that season. Rank and PosRank are season-wide (the legacy
//   "<team> Rank" per season, a rank among one franchise's players, isn't kept).
// - New: a game log by season, each start linked to its box score; personal bests link to theirs too.

import { franchises, index, load, player as loadPlayer } from "./data.js";
import { chrome, esc, param, setParams, status, teamLabel } from "./common.js";
import { headshots } from "./lineup.js";

const SCOPES = { reg: "Regular Season", post: "Postseason", championship: "Championship" };
const SLOT_LABEL = { QB: "QB", RB: "RB", WR: "WR", WRTE: "WR/TE", TE: "TE", FLEX1: "FLEX", FLEX2: "FLEX", DST: "D/ST", K: "K" };
const EXHIBITION = { BONE: "Boneheads", KNUCK: "Knuckleheads", ORIG: "Originalists", EXP: "Expansionists" };

let ctx = {}; // {p, teams, shots, scope, playoffTypes}

const teamCode = (code) => (ctx.teams[code] ? code : EXHIBITION[code] || code);
const fmt = (v, k) => (v === null || v === undefined ? "--" : k === "avg" ? v.toFixed(2) : v);

function boxLink(s) {
  return s.kind === "reg"
    ? `boxscores.html?year=${s.season}&week=${s.week}&game=${s.game_id}`
    : `playoffs.html?year=${s.season}&game=${s.game_id}`;
}

function matchup(s) {
  const me = `<b>${esc(teamCode(s.team))}</b>`;
  const opp = esc(teamCode(s.opponent));
  return s.home ? `${opp} at ${me}` : `${me} at ${opp}`;
}

function header(p) {
  const codes = [...new Set(p.starts.filter((s) => ctx.teams[s.team]).map((s) => s.team))];
  const teams = codes.map((c) => `<span class="chip">${teamLabel(ctx.teams[c], ctx.teams[c].name)}</span>`).join("");
  const img = ctx.shots.src[p.player_id] || ctx.shots.placeholder;
  const years = p.first_season ? (p.first_season === p.last_season ? `${p.first_season}` : `${p.first_season}–${p.last_season}`) : "";
  return `<div class="profile-photo"><img src="${esc(img)}" alt="" onerror="this.onerror=null;this.src='${esc(ctx.shots.placeholder)}'"></div>
    <div class="profile-main">
      <h1><span class="pos">${esc(p.position)}</span> ${esc(p.name)}</h1>
      <p class="note">${years ? `LOB starts ${years}` : "No LOB starts"}</p>
      <div class="chips">${teams}</div>
    </div>`;
}

function careerBox(p) {
  const r = p.totals.reg;
  const post = p.totals.post;
  const line = (label, value) => `<li><span>${label}</span><b>${value}</b></li>`;
  if (!r) return `<div class="card"><h2>Career</h2><p class="note">Player has never appeared in an LOB regular-season game.</p></div>`;
  return `<div class="card"><h2>Career</h2><ul class="kv">
    ${line("Total Points", r.points)}${line("Rank (Pos)", `${r.rank} (${r.pos_rank})`)}
    ${line("W/L Record", `${p.record.wins}-${p.record.losses}`)}${line("Starts", r.starts)}${line("Avg", r.avg.toFixed(2))}
    ${post ? line("Postseason Points", `${post.points} (rank ${post.rank})`) : ""}</ul></div>`;
}

function awardsBox(p) {
  const by = {};
  for (const a of p.awards) (by[a.award] ||= []).push(a.season);
  const badges = Object.entries(by)
    .map(([name, ys]) => `<div class="badge"><div class="award">${esc(name)}${ys.length > 1 ? ` (x${ys.length})` : ""}</div><div class="years">${ys.join(", ")}</div></div>`)
    .join("");
  return `<div class="card"><h2>Awards</h2>${badges || '<p class="note">None yet.</p>'}</div>`;
}

function bestsBox(p) {
  const b = p.bests;
  if (!b) return "";
  const item = (label, s) =>
    `<li><span>${label}</span><b>${s.points}</b><a href="${boxLink({ ...s, kind: "reg" })}">Week ${s.week}, ${s.season}: ${matchup(s)}</a></li>`;
  return `<div class="card"><h2>Personal Bests</h2><ul class="kv bests">${item("Highest Score", b.high)}${item("Lowest Score", b.low)}${item("First Start", b.first)}</ul></div>`;
}

function statTable(title, firstCol, rows, total) {
  const cols = [["points", "Points", "Pts"], ["starts", "Starts", "GS"], ["avg", "Avg", "Avg"], ["rank", "Rank", "Rk"], ["pos_rank", "PosRank", "PRk"]];
  const tr = (label, r, cls = "") => `<tr class="${cls}"><td class="name">${label}</td>${cols.map(([k]) => `<td>${fmt(r?.[k], k)}</td>`).join("")}</tr>`;
  const body = rows.map(([label, r]) => tr(label, r)).join("") + (total ? tr("All-Time", total, "total") : "");
  return `<table class="stat-table"><thead><tr class="hed1"><th colspan="6">${esc(title)}</th></tr>
    <tr class="hed2"><th class="name">${firstCol}</th>${cols.map(([, l, s]) => `<th><span class="long">${l}</span><span class="abbr">${s}</span></th>`).join("")}</tr></thead>
    <tbody>${body || '<tr><td colspan="6">No starts.</td></tr>'}</tbody></table>`;
}

function statsSection(p) {
  const v = p.stats[ctx.scope];
  const inScope = (s) => (ctx.scope === "reg" ? s.kind === "reg" : s.kind === "post");
  const seasonTeams = {};
  for (const s of p.starts) if (inScope(s) && ctx.teams[s.team]) (seasonTeams[s.season] ||= new Set()).add(s.team);
  const seasons = Object.keys(v.seasons)
    .sort()
    .map((y) => [`${y} <span class="note">${[...(seasonTeams[y] || [])].join(", ")}</span>`, v.seasons[y]]);
  const teams = Object.keys(v.franchises)
    .sort((a, b) => v.franchises[b].points - v.franchises[a].points)
    .map((c) => [`<span>${teamLabel(ctx.teams[c], ctx.teams[c]?.name || c)}</span>`, v.franchises[c]]);
  return `<div class="tables two">${statTable(`${SCOPES[ctx.scope]} by Season`, "Season", seasons, v.all)}${statTable(`${SCOPES[ctx.scope]} by Team`, "Team", teams, null)}</div>`;
}

function gameLog(p, year) {
  const rows = p.starts
    .filter((s) => s.season === year)
    .map((s) => {
      const what = s.kind === "reg" ? `Week ${s.week}` : `${esc(ctx.playoffTypes[s.type_code] || "Playoffs")} (wk ${s.week})`;
      const res = s.won === null || s.won === undefined ? "–" : s.won ? "W" : "L";
      return `<tr><td>${what}</td><td class="name">${matchup(s)}</td><td>${SLOT_LABEL[s.slot] || esc(s.slot)}</td><td>${s.points}</td>
        <td class="${s.won ? "win" : "loss"}">${res}</td><td><a href="${boxLink(s)}">Box Score</a></td></tr>`;
    })
    .join("");
  return `<table class="stat-table log"><thead><tr class="hed1"><th colspan="6">${year} Game Log</th></tr>
    <tr class="hed2"><th>Game</th><th class="name">Matchup</th><th>Slot</th><th>Pts</th><th>Result</th><th></th></tr></thead>
    <tbody>${rows || '<tr><td colspan="6">No starts.</td></tr>'}</tbody></table>`;
}

function drawScoped() {
  const p = ctx.p;
  for (const b of document.querySelectorAll("[data-scope]")) b.setAttribute("aria-pressed", String(b.dataset.scope === ctx.scope));
  document.getElementById("stats").innerHTML = statsSection(p);
}

function drawLog(year) {
  document.getElementById("log").innerHTML = gameLog(ctx.p, year);
}

async function render(pid) {
  status("loading", "Loading player…");
  let p;
  try {
    p = await loadPlayer(pid);
  } catch (err) {
    status("error", `Couldn't load that player (${err.message}).`);
    return;
  }
  ctx.p = p;
  document.title = `${p.name} · League of Brothers`;
  document.getElementById("profile").innerHTML = header(p);
  document.getElementById("cards").innerHTML = careerBox(p) + bestsBox(p) + awardsBox(p);
  drawScoped();
  const years = [...new Set(p.starts.map((s) => s.season))].sort((a, b) => b - a);
  const logSel = document.getElementById("log-year");
  logSel.innerHTML = years.map((y) => `<option>${y}</option>`).join("");
  document.getElementById("log-wrap").hidden = !years.length;
  if (years.length) drawLog(years[0]);
  document.getElementById("pick").value = "";
  status("done");
}

async function main() {
  chrome();
  let idx, list;
  try {
    [idx, ctx.teams, ctx.shots, list] = await Promise.all([index(), franchises(), headshots(), load("players/index.json")]);
  } catch (err) {
    status("error", `Couldn't load the site index (${err.message}).`);
    return;
  }
  ctx.playoffTypes = idx.playoff_types;
  ctx.scope = SCOPES[param("scope")] ? param("scope") : "reg";
  const byName = Object.fromEntries(list.map((p) => [`${p.name} (${p.position})`, p.player_id]));
  document.getElementById("names").innerHTML = Object.keys(byName)
    .sort()
    .map((n) => `<option value="${esc(n)}"></option>`)
    .join("");
  const ids = new Set(list.map((p) => p.player_id));
  const leader = list.filter((p) => p.totals.reg).sort((a, b) => a.totals.reg.rank - b.totals.reg.rank)[0].player_id;
  const current = () => (ids.has(param("player")) ? param("player") : leader);

  document.getElementById("pick").addEventListener("change", (e) => {
    const pid = byName[e.target.value];
    if (!pid) return;
    setParams({ player: pid });
    render(pid);
  });
  for (const b of document.querySelectorAll("[data-scope]")) {
    b.addEventListener("click", () => {
      ctx.scope = b.dataset.scope;
      setParams({ scope: ctx.scope === "reg" ? null : ctx.scope }, true);
      drawScoped();
    });
  }
  document.getElementById("log-year").addEventListener("change", (e) => drawLog(Number(e.target.value)));
  window.addEventListener("popstate", () => render(current()));
  render(current());
}

main();
