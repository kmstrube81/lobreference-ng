// Team profile page (port of data/raw/legacy/codepen/teamprofile/src/script.js).
//
// Kept from the legacy page:
// - Logo, team name and short code, current owner, awards (championships, division titles, the owner's Owner of the
//   Year) (script.js:568 insertTeamDetails).
// - Points For / Points Against / Record (all-time regular season; starter points without the home bonus, the legacy
//   `pointsfor`), and Team Information: stadium, location, budget (script.js:577). Budget is the legacy formula
//   (script.js:143 getBudget): over every transaction, + cash received, - cash paid; computed in build/build.py.
// - The franchise's player table: POS, name, all-time stats with this franchise and one season's (Year filter), ranked
//   among this franchise's players; name search; sortable columns; 20 per page (script.js:580 insertTable).
// Changed / fixed:
// - Opens the team in ?team=<code> (the legacy embed always opened USA Brother Beaters, audit §7 bug 7); a row of all
//   eight logos switches teams.
// - Owner awards come from week-level ownership (owners.json tenure), so co-owners and mid-season changes are right
//   (audit §7 bugs 2-3: the legacy page read owner sheets by row index, and its award string overwrote itself).
// - New: ownership history, playoff record, and a season-by-season table (name that season, record, PF/PA, titles).

import { franchises, index, load, team as loadTeam } from "./data.js";
import { chrome, esc, param, setParams, status, teamLabel } from "./common.js";
import { headshot, headshots } from "./lineup.js";

const STATS = [
  ["points", "Points", "Pts"],
  ["starts", "Starts", "GS"],
  ["avg", "Avg", "Avg"],
  ["rank", "Rank", "Rk"],
  ["pos_rank", "PosRank", "PRk"],
];
const PAGE = 20;
let ctx = {}; // {teams, shots, owners, t, year, q, sort, page, block}

const fmt = (v, k) => (v === null || v === undefined ? "--" : k === "avg" ? v.toFixed(2) : v);
const span = (ys) => ys.join(", ");

function tenureText(o) {
  const at = (s, w) => (w && w > 1 ? `${s} (wk ${w})` : `${s}`);
  const end = o.end_season === null ? "present" : at(o.end_season, o.end_week);
  return `${at(o.start_season, o.start_week)} – ${end}`;
}

function currentOwners(t) {
  return t.owners.filter((o) => o.end_season === null).map((o) => ctx.owners[o.owner_id]?.name || o.owner_id);
}

/** Owner of the Year seasons won while owning this franchise (week-level tenure; the award is end-of-season). */
function ootyYears(t) {
  const years = [];
  for (const o of t.owners) {
    for (const y of ctx.owners[o.owner_id]?.totals?.owner_of_the_year || []) {
      if (y >= o.start_season && (o.end_season === null || y < o.end_season || (y === o.end_season && o.end_week >= 14)))
        years.push(y);
    }
  }
  return [...new Set(years)].sort();
}

function header(t) {
  const owners = currentOwners(t);
  return `<div class="profile-photo team-logo"><img src="${esc(t.logo || "")}" alt=""></div>
    <div class="profile-main"><h1>${esc(t.name)} <span class="pos">${esc(t.franchise_id)}</span></h1>
      <p class="note">${owners.length ? `Owner: ${esc(owners.join(" & "))} · ` : ""}LOB since ${t.first_season}</p></div>`;
}

function cards(t) {
  const x = t.totals;
  const line = (label, value) => `<li><span>${label}</span><b>${value}</b></li>`;
  const pct = x.wins + x.losses ? (x.wins / (x.wins + x.losses)).toFixed(3).replace(/^0/, "") : "–";
  const badge = (name, ys) =>
    ys.length ? `<div class="badge"><div class="award">${name}${ys.length > 1 ? ` (x${ys.length})` : ""}</div><div class="years">${span(ys)}</div></div>` : "";
  const awards = badge("Champion", x.championships) + badge("Division Champion", x.division_titles) + badge("Owner of the Year", ootyYears(t));
  const owners = t.owners
    .map((o) => `<li><span>${esc(ctx.owners[o.owner_id]?.name || o.owner_id)}</span><b>${tenureText(o)}</b></li>`)
    .join("");
  return `<div class="card"><h2>All-Time</h2><ul class="kv">
      ${line("Record", `${x.wins}-${x.losses} (${pct})`)}${line("Points For", x.pf_raw)}${line("Points Against", x.pa_raw)}
      ${line("Playoff Appearances", x.playoff_appearances)}${line("Playoff Record", `${x.playoff_wins}-${x.playoff_losses}`)}</ul></div>
    <div class="card"><h2>Awards</h2>${awards || '<p class="note">None yet.</p>'}</div>
    <div class="card"><h2>Team Information</h2><ul class="kv">
      ${line("Stadium", esc(t.stadium || "–"))}${line("Location", esc(t.location || "–"))}${line("Budget", `$${x.budget}`)}</ul></div>
    <div class="card"><h2>Owners</h2><ul class="kv">${owners}</ul></div>`;
}

function seasonsTable(t) {
  const champs = new Set(t.totals.championships);
  const divs = new Set(t.totals.division_titles);
  const rows = [...t.seasons]
    .reverse()
    .map((s) => {
      const tag = (l, s) => `<span class="long">${l}</span><span class="abbr">${s}</span>`;
      const notes = [champs.has(s.season) ? tag("Champion", "Champ") : "", divs.has(s.season) ? tag("Division title", "Div") : ""]
        .filter(Boolean)
        .join(", ");
      const rec = s.wins === null ? "–" : `${s.wins}-${s.losses}`;
      return `<tr><td><a href="standings.html?year=${s.season}">${s.season}</a></td><td class="name">${esc(s.team_name)}</td>
        <td>${rec}</td><td>${s.pf_raw ?? "–"}</td><td>${s.pa_raw ?? "–"}</td><td class="titles">${notes}</td></tr>`;
    })
    .join("");
  return `<table class="stat-table"><thead><tr class="hed1"><th colspan="6">Season by Season (regular season)</th></tr>
    <tr class="hed2"><th>Season</th><th class="name">Team Name</th><th>Record</th><th><span class="long">Points For</span><span class="abbr">PF</span></th>
    <th><span class="long">Points Against</span><span class="abbr">PA</span></th><th class="titles">Titles</th></tr></thead><tbody>${rows}</tbody></table>`;
}

// ---- player table (all-time with this franchise + one season), sortable and paged like the Players page

function cell(p, block, key) {
  const r = block === "all" ? p.all : p.seasons[ctx.year];
  return r ? r[key] : null;
}

function sortedRows() {
  const { block, key, asc } = ctx.sort;
  const rows = ctx.t.players.filter((p) => !ctx.q || p.name.toLowerCase().includes(ctx.q));
  const val = (p) => (block === "player" ? (key === "pos" ? p.position : p.name) : cell(p, block, key));
  return rows.sort((a, b) => {
    const x = val(a);
    const y = val(b);
    if (x === null || x === undefined) return y === null || y === undefined ? a.all.rank - b.all.rank : 1;
    if (y === null || y === undefined) return -1;
    const c = typeof x === "string" ? x.localeCompare(y) : x - y;
    return (asc ? c : -c) || a.all.rank - b.all.rank;
  });
}

function drawPlayers() {
  const rows = sortedRows();
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  ctx.page = Math.min(ctx.page, pages);
  const arrow = (b, k) => (ctx.sort.block === b && ctx.sort.key === k ? (ctx.sort.asc ? " ▲" : " ▼") : "");
  const th = (b, k, label, cls = "") => `<th class="${cls}" data-block="${b}" data-key="${k}" tabindex="0">${label}${arrow(b, k)}</th>`;
  const label = (l, s) => `<span class="long">${l}</span><span class="abbr">${s}</span>`;
  const blocks = [
    ["all", `All-Time with ${esc(ctx.t.franchise_id)}`],
    ["year", `${ctx.year} Season`],
  ];
  const head = `<tr class="hed1"><th colspan="2"></th>${blocks.map(([b, l]) => `<th colspan="5" class="blk-${b}">${l}</th>`).join("")}</tr>
    <tr class="hed2">${th("player", "pos", "POS", "pos")}${th("player", "name", "Name", "name")}${blocks
      .map(([b]) => STATS.map(([k, l, s]) => th(b, k, label(l, s), `num blk-${b}`)).join(""))
      .join("")}</tr>`;
  const body = rows
    .slice((ctx.page - 1) * PAGE, ctx.page * PAGE)
    .map(
      (p) => `<tr><td class="pos">${esc(p.position)}</td>
      <td class="name"><a class="player-link" href="player.html?player=${encodeURIComponent(p.player_id)}"><span>${headshot(ctx.shots, p.player_id)}${esc(p.name)}</span></a></td>
      ${["all", "year"].map((b) => STATS.map(([k]) => `<td class="num blk-${b}">${fmt(cell(p, b, k), k)}</td>`).join("")).join("")}</tr>`,
    )
    .join("");
  const table = document.getElementById("players");
  table.className = `stat-table player-table team-players show-${ctx.block}`;
  table.innerHTML = `<thead>${head}</thead><tbody>${body || '<tr><td colspan="12">No players match.</td></tr>'}</tbody>`;
  for (const b of document.querySelectorAll("[data-show]")) b.setAttribute("aria-pressed", String(b.dataset.show === ctx.block));
  const btn = (p, l = p) => `<button type="button" data-page="${p}"${p === ctx.page ? ' class="active" aria-current="page"' : ""}>${l}</button>`;
  const nums = [...new Set([1, ctx.page - 1, ctx.page, ctx.page + 1, pages])].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  let html = ctx.page > 1 ? btn(ctx.page - 1, "◀") : "";
  nums.forEach((p, i) => {
    if (i && p - nums[i - 1] > 1) html += "<span>…</span>";
    html += btn(p);
  });
  document.getElementById("pager").innerHTML = html + (ctx.page < pages ? btn(ctx.page + 1, "▶") : "");
}

function switcher(code) {
  const codes = Object.keys(ctx.teams).sort((a, b) => ctx.teams[a].name.localeCompare(ctx.teams[b].name));
  return codes
    .map((c) => `<a class="team-pick${c === code ? " active" : ""}" href="team.html?team=${c}" data-team="${c}" title="${esc(ctx.teams[c].name)}" aria-label="${esc(ctx.teams[c].name)}">
      <img src="${esc(ctx.teams[c].logo || "")}" alt=""><span>${esc(c)}</span></a>`)
    .join("");
}

async function render(code) {
  document.getElementById("switch").innerHTML = switcher(code);
  if (!code) {
    for (const id of ["profile", "cards", "seasons-wrap", "players-wrap"]) document.getElementById(id).hidden = true;
    document.getElementById("pick-note").hidden = false;
    status("done");
    return;
  }
  document.getElementById("pick-note").hidden = true;
  status("loading", "Loading team…");
  let t;
  try {
    t = await loadTeam(code);
  } catch (err) {
    status("error", `Couldn't load that team (${err.message}).`);
    return;
  }
  ctx.t = t;
  document.title = `${t.name} · League of Brothers`;
  for (const id of ["profile", "cards", "seasons-wrap", "players-wrap"]) document.getElementById(id).hidden = false;
  document.getElementById("profile").innerHTML = header(t);
  document.getElementById("cards").innerHTML = cards(t);
  document.getElementById("seasons").innerHTML = seasonsTable(t);
  const years = [...new Set(t.players.flatMap((p) => Object.keys(p.seasons)))].sort((a, b) => b - a);
  const sel = document.getElementById("yr");
  sel.innerHTML = years.map((y) => `<option>${y}</option>`).join("");
  ctx.year = years[0];
  ctx.q = "";
  document.getElementById("q").value = "";
  ctx.sort = { block: "all", key: "rank", asc: true };
  ctx.page = 1;
  ctx.block = "all";
  drawPlayers();
  status("done");
}

async function main() {
  chrome();
  let ownerList;
  try {
    [ctx.teams, ctx.shots, ownerList] = await Promise.all([franchises(), headshots(), load("owners.json"), index()]);
  } catch (err) {
    status("error", `Couldn't load the site index (${err.message}).`);
    return;
  }
  ctx.owners = Object.fromEntries(ownerList.map((o) => [o.owner_id, o]));
  const current = () => (ctx.teams[param("team")] ? param("team") : null);

  document.getElementById("switch").addEventListener("click", (e) => {
    const a = e.target.closest("[data-team]");
    if (!a) return;
    e.preventDefault();
    setParams({ team: a.dataset.team });
    render(a.dataset.team);
  });
  document.getElementById("yr").addEventListener("change", (e) => {
    ctx.year = e.target.value;
    ctx.block = "year";
    ctx.sort = { block: "year", key: "rank", asc: true };
    ctx.page = 1;
    drawPlayers();
  });
  document.getElementById("q").addEventListener("input", (e) => {
    ctx.q = e.target.value.trim().toLowerCase();
    ctx.page = 1;
    drawPlayers();
  });
  for (const b of document.querySelectorAll("[data-show]")) {
    b.addEventListener("click", () => ((ctx.block = b.dataset.show), drawPlayers()));
  }
  document.getElementById("pager").addEventListener("click", (e) => {
    const p = e.target.closest("[data-page]");
    if (!p) return;
    ctx.page = Number(p.dataset.page);
    drawPlayers();
    document.getElementById("players").scrollIntoView({ block: "start" });
  });
  const table = document.getElementById("players");
  const sortBy = (th) => {
    const { block, key } = th.dataset;
    const same = ctx.sort.block === block && ctx.sort.key === key;
    ctx.sort = { block, key, asc: same ? !ctx.sort.asc : ["rank", "pos_rank", "name", "pos"].includes(key) };
    ctx.page = 1;
    drawPlayers();
  };
  table.addEventListener("click", (e) => {
    const th = e.target.closest("th[data-key]");
    if (th) sortBy(th);
  });
  table.addEventListener("keydown", (e) => {
    const th = e.target.closest("th[data-key]");
    if (th && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      sortBy(th);
    }
  });
  window.addEventListener("popstate", () => render(current()));
  render(current());
}

main();
