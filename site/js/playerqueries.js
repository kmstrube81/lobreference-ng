// Player finder (port of data/raw/legacy/codepen/player-queries/src/script.js).
//
// Kept from the legacy page:
// - "Find games where <Any player | Any QB/RB/WR/TE/FLEX/DST/K | a player> scored less than / greater than / exactly
//   N points" (index.html:3-17); FLEX means a RB, WR or TE by the player's position (script.js:254 buildQuery).
// - Advanced filters: week, year, playing for a team, on the road / at home (index.html:22-43).
// - Rows: name with position and team, points, "Week N YYYY", both teams with logo and final score, and "Count", how
//   many of the results belong to that player (script.js:188 buildTable).
// Changed / fixed:
// - Starts come from starts/{year}.json instead of a Sheets query, so the "Manual Query" box (raw gviz SQL) is gone.
// - New: Regular season (the legacy page's only set; the default) / Playoffs / All games (?games=post|all). Each week
//   of a two-week playoff game is its own result (Kasey, 2026-12-05); Pro Bowl / Futures exhibitions and empty
//   playoff slots are left out. Playoff rows show the round and link to the playoff box score.
// - The points filter is optional (the legacy page always applied one, starting at "less than 0", so its first
//   search found nothing). Results update as filters change (no Go button), every filter is in the query string,
//   rows sort by date, points or count, names link to the player page, and long lists page by 50.

import { index, load, playoffs, season } from "./data.js";
import { chrome, esc, param, setParams, status, teamLabel } from "./common.js";
import { headshot, headshots } from "./lineup.js";

const PAGE = 50;
const OPS = { lt: ["less than", (a, b) => a < b], gt: ["more than", (a, b) => a > b], eq: ["exactly", (a, b) => a === b] };
const KEYS = ["games", "pos", "player", "pts", "year", "week", "team", "side", "sort"];
const SETS = { reg: "regular-season", post: "playoff", all: "" };
const POS = { QB: ["QB"], RB: ["RB"], WR: ["WR"], TE: ["TE"], FLEX: ["RB", "WR", "TE"], DST: ["DST"], K: ["K"] };

let ctx = {}; // {players: {pid: index row}, byLabel: {label: pid}, teams, names, games: {key: game}, starts, shots, shown}

const $ = (id) => document.getElementById(id);

/** "gt10" -> {op: "gt", value: 10}; anything else -> null. */
function rule(v) {
  const m = /^(lt|gt|eq)(-?\d+(?:\.\d+)?)$/.exec(v || "");
  return m ? { op: m[1], value: Number(m[2]) } : null;
}

const gameKey = (kind, id) => `${kind}:${id}`;

function filters() {
  const f = Object.fromEntries(KEYS.map((k) => [k, param(k) || ""]));
  if (!Object.hasOwn(SETS, f.games)) f.games = "reg";
  if (!ctx.players[f.player]) f.player = "";
  if (f.player || !POS[f.pos]) f.pos = "";
  if (!ctx.teams[f.team]) f.team = "";
  f.pts = rule(f.pts);
  return f;
}

function rows(f) {
  const out = [];
  const year = Number(f.year);
  const week = Number(f.week);
  const positions = f.pos ? new Set(POS[f.pos]) : null;
  for (const s of ctx.starts) {
    if (f.games !== "all" && s.kind !== f.games) continue;
    if (year && s.season !== year) continue;
    if (week && s.week !== week) continue;
    if (f.player && s.player_id !== f.player) continue;
    if (positions && !positions.has(ctx.players[s.player_id]?.position)) continue;
    if (f.team && s.team !== f.team) continue;
    if (f.side && s.side !== f.side) continue;
    if (f.pts && !OPS[f.pts.op][1](s.points, f.pts.value)) continue;
    out.push(s);
  }
  const count = {};
  for (const s of out) count[s.player_id] = (count[s.player_id] || 0) + 1;
  const order = (a, b) => b.season - a.season || b.week - a.week || a.game_id - b.game_id || a.n - b.n;
  const by = {
    new: order,
    old: (a, b) => -order(a, b),
    "pts-desc": (a, b) => b.points - a.points,
    "pts-asc": (a, b) => a.points - b.points,
    count: (a, b) => count[b.player_id] - count[a.player_id] || ctx.players[a.player_id].name.localeCompare(ctx.players[b.player_id].name),
  };
  return { list: out.sort((a, b) => (by[f.sort] || order)(a, b) || order(a, b)), count };
}

function bugSide(g, s) {
  const code = g[s].franchise_id;
  const lost = g.winner && g.winner !== code ? " losing" : "";
  const seed = g[s].seed ? `${g[s].seed}. ` : "";
  return `<li class="bug-team${lost}">${s === "home" ? '<span class="at">@</span>' : '<span class="at"></span>'}${teamLabel(ctx.teams[code], seed + (ctx.names[g.season]?.[code] || code))}<span class="bug-score">${g[s].final}</span></li>`;
}

function row(s, count) {
  const p = ctx.players[s.player_id];
  const g = ctx.games[gameKey(s.kind, s.game_id)];
  const when =
    s.kind === "reg"
      ? `<a class="player-link" href="boxscores.html?year=${s.season}&week=${s.week}&game=${s.game_id}">Week ${s.week}<span class="yr"> ${s.season}</span></a>`
      : `<a class="player-link" href="playoffs.html?year=${s.season}&game=${s.game_id}">${esc(g?.type || "Playoffs")}<span class="yr"> ${s.season}</span></a>
         <span class="note">Week ${s.week}</span>`;
  const name = `<span class="who">${headshot(ctx.shots, s.player_id)}<a class="player-link" href="player.html?player=${encodeURIComponent(s.player_id)}">${esc(p?.name || s.player_id)}</a>
    <span class="short">${esc(p?.position || "")}, ${esc(s.team)}</span></span>`;
  const game = g ? `<ul class="mini-bug">${bugSide(g, "away")}${bugSide(g, "home")}</ul>` : "";
  return `<tr><td class="name">${name}</td><td class="pts">${s.points}</td><td class="when">${when}</td><td class="game">${game}</td><td>${count[s.player_id]}</td></tr>`;
}

function draw() {
  const f = filters();
  for (const k of ["games", "pos", "year", "week", "team", "side", "sort"]) $(k).value = f[k] || (k === "sort" ? "new" : k === "games" ? "reg" : "");
  $("player").value = f.player ? ctx.players[f.player].label : "";
  $("pos").disabled = Boolean(f.player);
  const r = document.querySelector('[data-rule="pts"]');
  r.querySelector("select").value = f.pts?.op || "";
  r.querySelector("input").value = f.pts ? f.pts.value : "";
  r.querySelector("input").disabled = !f.pts;

  const { list, count } = rows(f);
  const shown = list.slice(0, ctx.shown);
  const kind = SETS[f.games] ? `${SETS[f.games]} ` : "";
  $("note").textContent = list.length
    ? `${list.length} ${kind}start${list.length === 1 ? "" : "s"} · ${Object.keys(count).length} player${Object.keys(count).length === 1 ? "" : "s"}`
    : "No starts match.";
  $("view").innerHTML = list.length
    ? `<div class="table-wrap"><table class="stat-table query-table player-query"><thead><tr class="hed1"><th colspan="5">Results</th></tr>
        <tr class="hed2"><th class="name">Name</th><th><span class="long">Points</span><span class="abbr">Pts</span></th><th>${f.games === "reg" ? "Week" : f.games === "post" ? "Round" : "Week / Round"}</th><th class="name">Game</th><th title="results for this player in this search"><span class="long">Count</span><span class="abbr">#</span></th></tr></thead>
        <tbody>${shown.map((s) => row(s, count)).join("")}</tbody></table></div>
      ${list.length > shown.length ? `<p><button type="button" id="more" class="link-button">Show ${Math.min(PAGE, list.length - shown.length)} more (${list.length - shown.length} left)</button></p>` : ""}`
    : "";
  $("more")?.addEventListener("click", () => {
    ctx.shown += PAGE;
    draw();
  });
}

/** Form -> query string -> redraw. */
function submit() {
  const v = {};
  for (const k of ["pos", "year", "week", "team", "side"]) v[k] = $(k).value || null;
  v.games = $("games").value === "reg" ? null : $("games").value;
  v.sort = $("sort").value === "new" ? null : $("sort").value;
  const typed = $("player").value.trim();
  if (typed && !ctx.byLabel[typed.toLowerCase()]) return; // wait for a name from the list
  v.player = typed ? ctx.byLabel[typed.toLowerCase()] : null;
  if (v.player) v.pos = null;
  const r = document.querySelector('[data-rule="pts"]');
  const op = r.querySelector("select").value;
  const input = r.querySelector("input");
  input.disabled = !op;
  if (op && input.value === "") {
    input.focus(); // wait for a number before searching
    return;
  }
  v.pts = op ? `${op}${Number(input.value)}` : null;
  ctx.shown = PAGE;
  setParams(v, true);
  draw();
}

async function main() {
  chrome();
  let idx, roster, seasons, posts, starts;
  try {
    idx = await index();
    [roster, ctx.shots, seasons, posts, starts] = await Promise.all([
      load("players/index.json"),
      headshots(),
      Promise.all(idx.seasons.map((y) => season(y))),
      Promise.all(idx.playoff_seasons.map((y) => playoffs(y))),
      Promise.all(idx.seasons.map((y) => load(`starts/${y}.json`))),
    ]);
  } catch (err) {
    status("error", `Couldn't load the starts (${err.message}).`);
    return;
  }
  ctx.teams = Object.fromEntries(idx.franchises.map((f) => [f.franchise_id, f]));
  ctx.names = Object.fromEntries(seasons.map((s) => [s.season, Object.fromEntries(s.teams.map((t) => [t.franchise_id, t.team_name]))]));
  ctx.players = Object.fromEntries(roster.map((p) => [p.player_id, { ...p, label: `${p.name} (${p.position})` }]));
  ctx.byLabel = {};
  for (const p of Object.values(ctx.players)) {
    ctx.byLabel[p.label.toLowerCase()] = p.player_id;
    ctx.byLabel[p.name.toLowerCase()] ??= p.player_id;
  }
  // Each start's game, for the scorebug: regular-season finals, and each playoff leg's own finals.
  ctx.games = {};
  for (const s of seasons)
    for (const g of s.schedule)
      ctx.games[gameKey("reg", g.game_id)] = {
        season: s.season,
        winner: g.winner,
        away: { franchise_id: g.away_franchise, final: g.away_final },
        home: { franchise_id: g.home_franchise, final: g.home_final },
      };
  const exhibition = new Set();
  for (const p of posts)
    for (const g of p.games) {
      if (g.exhibition) exhibition.add(gameKey("post", g.game_id));
      // A leg of a two-week game has no winner of its own, so its scorebug dims neither side.
      const m = p.matchups.find((x) => x.game_ids.includes(g.game_id));
      ctx.games[gameKey("post", g.game_id)] = {
        season: p.season,
        type: g.type,
        winner: m && m.game_ids.length === 1 ? m.winner : null,
        away: { franchise_id: g.away.side, final: g.away.final, seed: g.away.seed },
        home: { franchise_id: g.home.side, final: g.home.final, seed: g.home.seed },
      };
    }
  ctx.starts = starts
    .flat()
    .filter((s) => s.player_id && ctx.players[s.player_id] && !exhibition.has(gameKey(s.kind, s.game_id)))
    .map((s, n) => ({ ...s, n }));
  ctx.shown = PAGE;

  $("player-list").innerHTML = Object.values(ctx.players)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => `<option value="${esc(p.label)}"></option>`)
    .join("");
  $("team").innerHTML += [...idx.franchises]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((f) => `<option value="${esc(f.franchise_id)}">${esc(f.name)}</option>`)
    .join("");
  $("year").innerHTML += [...idx.seasons].sort((a, b) => b - a).map((y) => `<option value="${y}">${y}</option>`).join("");
  const maxWeek = Math.max(...ctx.starts.map((s) => s.week));
  $("week").innerHTML += Array.from({ length: maxWeek }, (_, i) => `<option value="${i + 1}">Week ${i + 1}</option>`).join("");
  document.querySelector('[data-rule="pts"]').insertAdjacentHTML(
    "beforeend",
    `<select aria-label="comparison"><option value="">any</option>${Object.entries(OPS)
      .map(([op, [label]]) => `<option value="${op}">${label}</option>`)
      .join("")}</select><input type="number" step="1" inputmode="numeric" aria-label="points"><span>pts</span>`,
  );

  const form = $("query");
  form.addEventListener("change", submit);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submit();
  });
  $("player").addEventListener("input", () => {
    const typed = $("player").value.trim();
    if (!typed || ctx.byLabel[typed.toLowerCase()]) submit(); // picked from the list, or cleared
  });
  $("reset").addEventListener("click", () => {
    setParams(Object.fromEntries(KEYS.map((k) => [k, null])));
    ctx.shown = PAGE;
    draw();
  });
  window.addEventListener("popstate", draw);
  status("done");
  draw();
}

main();
