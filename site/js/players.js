// Player table page (port of data/raw/legacy/codepen/player-table/src/script.js, which was embedded three times with
// a different `headline`: Regular Season, Post Season, Championship; index.html:2).
//
// Kept from the legacy page:
// - One row per player: POS, name with headshot, then a 5-column block (Points, Starts, Avg, Rank, PosRank) for
//   all-time, one franchise (Team filter) and one season (Year filter) (script.js:472 insertTable).
// - Filters: position, name search, team, year. Click any column header to sort; click again to reverse
//   (script.js:308 sortCol); "--" for no starts, sorted last. 20 rows per page with page buttons.
// - Narrow screens show one block at a time ("Toggle Columns", script.js:208).
// Changed / fixed:
// - One page with a Regular Season / Postseason / Championship switch instead of three embeds; numbers come from the
//   build (build/players.py, golden-tested against the legacy Player_Index tabs).
// - The FLEX position filter matches RB, WR and TE (the legacy filter compared "FLEX" to the position text, so it
//   matched no one).
// - The Team and Year filters also narrow the rows to players with a start there ("Only players with starts"
//   checkbox, on by default when a team or year is picked); the legacy page listed every player with "--".
// - Picking a team or year sorts by that block's rank (the legacy page kept all-time order).
// - Scope, position, team and year are in the query string (?scope=post&team=BB&year=2020).

import { franchises, index, load } from "./data.js";
import { chrome, esc, param, setParams, status } from "./common.js";
import { headshot, headshots } from "./lineup.js";

const SCOPES = { reg: "Regular Season", post: "Postseason", championship: "Championship" };
const SCOPE_NOTE = {
  reg: "Regular-season starts.",
  post: "Playoff starts (championship bracket, third place and consolation games); the Pro Bowl and Futures Game don't count.",
  championship: "Starts for the two Becker Bowl teams in their championship run: the final, plus the semifinal from 2019.",
};
// [key, label, short label for phones]
const STATS = [
  ["points", "Points", "Pts"],
  ["starts", "Starts", "GS"],
  ["avg", "Avg", "Avg"],
  ["rank", "Rank", "Rk"],
  ["pos_rank", "PosRank", "PRk"],
];
const POSITIONS = ["QB", "RB", "WR", "TE", "FLEX", "DST", "K"];
const PAGE = 20;

let st = { rows: [], sort: { block: "all", key: "rank", asc: true }, page: 1, block: "all" };

function cell(row, block, key) {
  const r = block === "all" ? row.all : block === "team" ? row.franchises[st.team] : row.seasons[st.year];
  return r ? r[key] : null;
}

function matches(row) {
  const pos = st.pos;
  if (pos && !(pos === "FLEX" ? ["RB", "WR", "TE"].includes(row.position) : row.position === pos)) return false;
  if (st.q && !row.name.toLowerCase().includes(st.q)) return false;
  if (st.only && st.team && !row.franchises[st.team]) return false;
  if (st.only && st.year && !row.seasons[st.year]) return false;
  return true;
}

function sorted(rows) {
  const { block, key, asc } = st.sort;
  const val = (r) => (block === "player" ? (key === "pos" ? r.position : r.name) : cell(r, block, key));
  return [...rows].sort((a, b) => {
    const x = val(a);
    const y = val(b);
    if (x === null || x === undefined) return y === null || y === undefined ? a.all.rank - b.all.rank : 1; // "--" last
    if (y === null || y === undefined) return -1;
    const c = typeof x === "string" ? x.localeCompare(y) : x - y;
    return (asc ? c : -c) || a.all.rank - b.all.rank;
  });
}

function head() {
  const arrow = (block, key) => (st.sort.block === block && st.sort.key === key ? (st.sort.asc ? " ▲" : " ▼") : "");
  const th = (block, key, label, cls = "") =>
    `<th class="${cls}" data-block="${block}" data-key="${key}" tabindex="0">${label}${arrow(block, key)}</th>`;
  const blocks = [
    ["all", "All-Time"],
    ["team", st.team ? `${esc(st.teamName)} (${esc(st.team)})` : "Team: pick one above"],
    ["year", st.year ? `${st.year} Season` : "Season: pick one above"],
  ];
  const top = blocks.map(([b, label]) => `<th colspan="5" class="blk-${b}">${label}</th>`).join("");
  const label = (l, s) => `<span class="long">${l}</span><span class="abbr">${s}</span>`;
  const sub = blocks.map(([b]) => STATS.map(([k, l, s]) => th(b, k, label(l, s), `num blk-${b}`)).join("")).join("");
  return `<tr class="hed1"><th colspan="2"></th>${top}</tr>
    <tr class="hed2">${th("player", "pos", "POS", "pos")}${th("player", "name", "Name", "name")}${sub}</tr>`;
}

function body(rows) {
  const fmt = (v, k) => (v === null || v === undefined ? "--" : k === "avg" ? v.toFixed(2) : v);
  return rows
    .map(
      (r) => `<tr><td class="pos">${esc(r.position)}</td>
      <td class="name"><span>${headshot(st.shots, r.player_id)}${esc(r.name)}</span></td>
      ${["all", "team", "year"]
        .map((b) => STATS.map(([k]) => `<td class="num blk-${b}${k === "points" ? " score" : ""}">${fmt(cell(r, b, k), k)}</td>`).join(""))
        .join("")}</tr>`,
    )
    .join("");
}

function draw() {
  const rows = sorted(st.rows.filter(matches));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  st.page = Math.min(st.page, pages);
  const slice = rows.slice((st.page - 1) * PAGE, st.page * PAGE);
  const table = document.getElementById("table");
  table.className = `stat-table player-table show-${st.block}`;
  table.innerHTML = `<thead>${head()}</thead><tbody>${body(slice) || '<tr><td colspan="17">No players match.</td></tr>'}</tbody>`;
  document.getElementById("count").textContent = `${rows.length} player${rows.length === 1 ? "" : "s"}`;
  const pager = document.getElementById("pager");
  const btn = (p, label = p) => `<button type="button" data-page="${p}"${p === st.page ? ' class="active" aria-current="page"' : ""}>${label}</button>`;
  const nums = [...new Set([1, st.page - 1, st.page, st.page + 1, pages])].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  let html = st.page > 1 ? btn(st.page - 1, "◀") : "";
  nums.forEach((p, i) => {
    if (i && p - nums[i - 1] > 1) html += "<span>…</span>";
    html += btn(p);
  });
  html += st.page < pages ? btn(st.page + 1, "▶") : "";
  pager.innerHTML = html;
}

async function load_(scope) {
  status("loading", "Loading players…");
  try {
    st.rows = await load(`player_stats/${scope}.json`);
  } catch (err) {
    status("error", `Couldn't load player stats (${err.message}).`);
    return false;
  }
  status("done");
  return true;
}

function syncControls() {
  document.getElementById("headline").textContent = `${SCOPES[st.scope]} Stats`;
  document.getElementById("scope-note").textContent = SCOPE_NOTE[st.scope];
  for (const b of document.querySelectorAll("[data-scope]")) b.setAttribute("aria-pressed", String(b.dataset.scope === st.scope));
  for (const b of document.querySelectorAll("[data-show]")) b.setAttribute("aria-pressed", String(b.dataset.show === st.block));
}

async function main() {
  chrome();
  let idx, teams;
  try {
    [idx, teams, st.shots] = await Promise.all([index(), franchises(), headshots()]);
  } catch (err) {
    status("error", `Couldn't load the site index (${err.message}).`);
    return;
  }
  const codes = Object.keys(teams).sort((a, b) => teams[a].name.localeCompare(teams[b].name));
  const years = [...idx.seasons].sort((a, b) => b - a);
  const scope = param("scope");
  st.scope = SCOPES[scope] ? scope : "reg";
  st.pos = POSITIONS.includes(param("pos")) ? param("pos") : "";
  st.team = codes.includes(param("team")) ? param("team") : "";
  st.year = years.includes(Number(param("year"))) ? String(Number(param("year"))) : "";
  st.only = true;
  st.q = "";

  const posSel = document.getElementById("pos");
  posSel.innerHTML = `<option value="">All</option>${POSITIONS.map((p) => `<option>${p}</option>`).join("")}`;
  posSel.value = st.pos;
  const teamSel = document.getElementById("team");
  teamSel.innerHTML = `<option value="">--</option>${codes.map((c) => `<option value="${c}">${esc(teams[c].name)}</option>`).join("")}`;
  teamSel.value = st.team;
  const yearSel = document.getElementById("yr");
  yearSel.innerHTML = `<option value="">--</option>${years.map((y) => `<option>${y}</option>`).join("")}`;
  yearSel.value = st.year;
  st.teamName = st.team ? teams[st.team].name : "";

  const changed = () => {
    st.page = 1;
    setParams({ scope: st.scope === "reg" ? null : st.scope, pos: st.pos || null, team: st.team || null, year: st.year || null }, true);
    draw();
  };
  posSel.addEventListener("change", () => ((st.pos = posSel.value), changed()));
  teamSel.addEventListener("change", () => {
    st.team = teamSel.value;
    st.teamName = st.team ? teams[st.team].name : "";
    if (st.team) [st.block, st.sort] = ["team", { block: "team", key: "rank", asc: true }];
    else if (st.sort.block === "team") st.sort = { block: "all", key: "rank", asc: true };
    syncControls();
    changed();
  });
  yearSel.addEventListener("change", () => {
    st.year = yearSel.value;
    if (st.year) [st.block, st.sort] = ["year", { block: "year", key: "rank", asc: true }];
    else if (st.sort.block === "year") st.sort = { block: "all", key: "rank", asc: true };
    syncControls();
    changed();
  });
  document.getElementById("only").addEventListener("change", (e) => ((st.only = e.target.checked), changed()));
  document.getElementById("q").addEventListener("input", (e) => ((st.q = e.target.value.trim().toLowerCase()), (st.page = 1), draw()));
  for (const b of document.querySelectorAll("[data-scope]")) {
    b.addEventListener("click", async () => {
      st.scope = b.dataset.scope;
      syncControls();
      if (await load_(st.scope)) changed();
    });
  }
  for (const b of document.querySelectorAll("[data-show]")) {
    b.addEventListener("click", () => ((st.block = b.dataset.show), syncControls(), draw()));
  }
  document.getElementById("pager").addEventListener("click", (e) => {
    const p = e.target.closest("[data-page]");
    if (!p) return;
    st.page = Number(p.dataset.page);
    draw();
    document.getElementById("table").scrollIntoView({ block: "start" });
  });
  const sortBy = (th) => {
    const { block, key } = th.dataset;
    const same = st.sort.block === block && st.sort.key === key;
    // ranks and names start ascending; totals start high-to-low
    const startAsc = ["rank", "pos_rank", "name", "pos"].includes(key);
    st.sort = { block, key, asc: same ? !st.sort.asc : startAsc };
    st.page = 1;
    draw();
  };
  const table = document.getElementById("table");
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

  st.block = st.year ? "year" : st.team ? "team" : "all";
  st.sort = { block: st.block, key: "rank", asc: true }; // a picked team or season ranks by that block
  syncControls();
  if (await load_(st.scope)) draw();
}

main();
