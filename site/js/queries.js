// Game finder (port of data/raw/legacy/codepen/queries/src/script.js).
//
// Kept from the legacy page:
// - "Find games involving <team> vs. <team>" (Any team on either side), and the advanced filters: week, year, team on
//   the road / at home, margin of victory, team score, opponent score and combined score, each "less than", "greater
//   than" or "exactly" a number (index.html:3-60, script.js:430 buildQuery).
// - With a team picked, each row shows its W/L and the summary line gives the record (script.js:268, 358).
// - Rows: team + W/L, "Week N YYYY", both teams with logo and score, margin (script.js:345 buildTable).
// Changed / fixed:
// - Games come from seasons/{year}.json schedules instead of a Sheets query, so the "Manual Query" box (raw gviz
//   SQL, script.js:213) is gone.
// - New: Regular season (the legacy page's only set; the default) / Playoffs / All games (?games=post|all). Playoff
//   games come from playoffs/{year}.json matchups: a two-week game is one result with its summed totals (Kasey,
//   2026-12-05), seeds show before the names, and Pro Bowl / Futures exhibitions are left out.
// - Scores are finals (with the home bonus) and the winner is the data's `winner` (home team wins ties), so a tie
//   counts as a home win; the legacy page used ">=" for the home side only when the picked team was at home.
// - "Team score" with no team picked means either team's score (legacy `F … OR G …` without parentheses could
//   ignore the other filters, script.js:536). Picking only an opponent treats it as the team.
// - Results update as filters change (no Go button), every filter is in the query string so a search can be linked,
//   rows sort by date, margin or combined points, and each week links to its box score. Long lists page by 50.

import { index, playoffs, season } from "./data.js";
import { chrome, esc, param, setParams, status, teamLabel } from "./common.js";

const PAGE = 50;
const OPS = { lt: ["less than", (a, b) => a < b], gt: ["more than", (a, b) => a > b], eq: ["exactly", (a, b) => a === b] };
const RULES = ["mov", "score", "oscore", "com"];
const KEYS = ["games", "team", "opp", "side", "year", "week", "sort", ...RULES];
const SETS = { reg: "regular-season", post: "playoff", all: "" };

let ctx = {}; // {teams: {code: franchise}, games: [...], shown}

const $ = (id) => document.getElementById(id);

/** "gt10" -> {op: "gt", value: 10}; anything else -> null. */
function rule(v) {
  const m = /^(lt|gt|eq)(\d+(?:\.\d+)?)$/.exec(v || "");
  return m ? { op: m[1], value: Number(m[2]) } : null;
}

const test = (r, x) => !r || OPS[r.op][1](x, r.value);

/** Read the filters from the query string. Only an opponent picked: it becomes the team. */
function filters() {
  const f = Object.fromEntries(KEYS.map((k) => [k, param(k) || ""]));
  if (!ctx.teams[f.team]) f.team = "";
  if (!ctx.teams[f.opp] || f.opp === f.team) f.opp = "";
  if (!f.team && f.opp) [f.team, f.opp] = [f.opp, ""];
  if (!f.team) f.side = "";
  for (const k of RULES) f[k] = rule(f[k]);
  if (!f.team) f.oscore = null;
  if (!Object.hasOwn(SETS, f.games)) f.games = "reg";
  return f;
}

/** One row per game; with a team picked, seen from its side. */
function rows(f) {
  const out = [];
  for (const g of ctx.games) {
    if (f.games !== "all" && g.kind !== f.games) continue;
    if (f.year && g.season !== Number(f.year)) continue;
    if (f.week && !g.weeks.includes(Number(f.week))) continue;
    const margin = Math.abs(g.home_final - g.away_final);
    const combined = g.home_final + g.away_final;
    if (!test(f.mov, margin) || !test(f.com, combined)) continue;
    if (f.team) {
      const side = g.home_franchise === f.team ? "home" : g.away_franchise === f.team ? "away" : null;
      if (!side || (f.side && f.side !== side)) continue;
      const other = side === "home" ? "away" : "home";
      if (f.opp && g[`${other}_franchise`] !== f.opp) continue;
      if (!test(f.score, g[`${side}_final`]) || !test(f.oscore, g[`${other}_final`])) continue;
      out.push({ g, margin, combined, won: g.winner === f.team });
    } else {
      if (f.score && !test(f.score, g.home_final) && !test(f.score, g.away_final)) continue;
      out.push({ g, margin, combined, won: null });
    }
  }
  const by = {
    new: (a, b) => b.g.season - a.g.season || b.g.week - a.g.week || a.g.order - b.g.order,
    old: (a, b) => a.g.season - b.g.season || a.g.week - b.g.week || a.g.order - b.g.order,
    "mov-desc": (a, b) => b.margin - a.margin,
    "mov-asc": (a, b) => a.margin - b.margin,
    "com-desc": (a, b) => b.combined - a.combined,
    "com-asc": (a, b) => a.combined - b.combined,
  };
  return out.sort((a, b) => (by[f.sort] || by.new)(a, b) || by.new(a, b));
}

function side(g, s) {
  const code = g[`${s}_franchise`];
  const lost = g.winner !== code ? " losing" : "";
  const bonus = s === "home" && g.home_bonus ? ` title="includes ${g.home_bonus}-point home bonus"` : "";
  const seed = g[`${s}_seed`] ? `${g[`${s}_seed`]}. ` : "";
  return `<li class="bug-team${lost}">${s === "home" ? '<span class="at">@</span>' : '<span class="at"></span>'}${teamLabel(ctx.teams[code], seed + (ctx.names[g.season][code] || code))}<span class="bug-score"${bonus}>${g[`${s}_final`]}</span></li>`;
}

function row(r, f) {
  const g = r.g;
  const result = f.team ? `<td class="result ${r.won ? "win" : "loss"}">${r.won ? "W" : "L"}</td>` : "";
  const when =
    g.kind === "reg"
      ? `<a class="player-link" href="boxscores.html?year=${g.season}&week=${g.week}&game=${g.game_id}">Week ${g.week}<span class="yr"> ${g.season}</span></a>`
      : `<a class="player-link" href="playoffs.html?year=${g.season}&game=${g.game_id}">${esc(g.type)}<span class="yr"> ${g.season}</span></a>
         <span class="note">${g.weeks.length > 1 ? `Weeks ${g.weeks.join("–")}` : `Week ${g.week}`}</span>`;
  return `<tr>${result}<td class="when">${when}</td>
    <td class="game"><ul class="mini-bug">${side(g, "away")}${side(g, "home")}</ul></td><td>${r.margin}</td><td>${r.combined}</td></tr>`;
}

function summary(list, f) {
  if (!list.length) return "No games match.";
  let s = `${list.length} ${SETS[f.games] ? `${SETS[f.games]} ` : ""}game${list.length === 1 ? "" : "s"}`;
  if (f.team) {
    const w = list.filter((r) => r.won).length;
    s += ` · ${ctx.teams[f.team].name}: ${w}-${list.length - w}`;
  }
  return s;
}

function draw() {
  const f = filters();
  // Reflect the (normalised) filters in the form.
  for (const k of ["games", "team", "opp", "side", "year", "week", "sort"]) $(k).value = f[k] || (k === "sort" ? "new" : "");
  for (const k of RULES) {
    const el = document.querySelector(`[data-rule="${k}"]`);
    el.querySelector("select").value = f[k]?.op || "";
    el.querySelector("input").value = f[k] ? f[k].value : "";
    el.querySelector("input").disabled = !f[k];
  }
  $("side-wrap").hidden = !f.team;
  document.querySelector('[data-rule="oscore"]').hidden = !f.team;
  $("score-label").textContent = f.team ? `${ctx.teams[f.team].name} score` : "Either team's score";
  $("oscore-label").textContent = f.opp ? `${ctx.teams[f.opp].name} score` : "Opponent's score";

  const list = rows(f);
  const shown = list.slice(0, ctx.shown);
  $("note").textContent = summary(list, f);
  $("view").innerHTML = list.length
    ? `<div class="table-wrap"><table class="stat-table query-table"><thead><tr class="hed1"><th colspan="${f.team ? 5 : 4}">Results</th></tr>
        <tr class="hed2">${f.team ? "<th>W/L</th>" : ""}<th>${f.games === "reg" ? "Week" : f.games === "post" ? "Round" : "Week / Round"}</th><th class="name">Game</th><th title="margin of victory"><span class="long">Margin</span><span class="abbr">MOV</span></th><th title="combined score"><span class="long">Combined</span><span class="abbr">Tot</span></th></tr></thead>
        <tbody>${shown.map((r) => row(r, f)).join("")}</tbody></table></div>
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
  for (const k of ["team", "opp", "side", "year", "week"]) v[k] = $(k).value || null;
  v.games = $("games").value === "reg" ? null : $("games").value;
  v.sort = $("sort").value === "new" ? null : $("sort").value;
  for (const k of RULES) {
    const el = document.querySelector(`[data-rule="${k}"]`);
    const op = el.querySelector("select").value;
    const input = el.querySelector("input");
    input.disabled = !op;
    if (op && (input.value === "" || Number(input.value) < 0)) {
      input.focus(); // wait for a number before searching
      return;
    }
    v[k] = op ? `${op}${Number(input.value)}` : null;
  }
  if (!v.team) v.side = null;
  ctx.shown = PAGE;
  setParams(v, true);
  draw();
}

async function main() {
  chrome();
  let idx, seasons, posts;
  try {
    idx = await index();
    [seasons, posts] = await Promise.all([
      Promise.all(idx.seasons.map((y) => season(y))),
      Promise.all(idx.playoff_seasons.map((y) => playoffs(y))),
    ]);
  } catch (err) {
    status("error", `Couldn't load the games (${err.message}).`);
    return;
  }
  ctx.teams = Object.fromEntries(idx.franchises.map((f) => [f.franchise_id, f]));
  ctx.names = Object.fromEntries(seasons.map((s) => [s.season, Object.fromEntries(s.teams.map((t) => [t.franchise_id, t.team_name]))]));
  const reg = seasons.flatMap((s) =>
    s.schedule.filter((g) => g.winner).map((g) => ({ ...g, season: s.season, kind: "reg", weeks: [g.week], order: g.game_id })),
  );
  // One row per playoff matchup (a two-week game counts once, with its summed totals); exhibitions left out.
  const post = posts.flatMap((p) => {
    const exhibition = new Set(p.games.filter((g) => g.exhibition).map((g) => g.game_id));
    return p.matchups
      .filter((m) => m.winner && !m.game_ids.some((id) => exhibition.has(id)))
      .map((m) => ({
        season: p.season,
        kind: "post",
        type: m.type,
        weeks: m.weeks,
        week: m.weeks[m.weeks.length - 1],
        order: m.type_code === 1 ? -1 : m.game_ids[0], // the championship first within its week
        game_id: m.game_ids[0],
        away_franchise: m.away,
        home_franchise: m.home,
        away_final: m.away_total,
        home_final: m.home_total,
        away_seed: m.away_seed,
        home_seed: m.home_seed,
        winner: m.winner,
      }));
  });
  ctx.games = [...reg, ...post];
  ctx.shown = PAGE;

  const teamOpts = [...idx.franchises]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((f) => `<option value="${esc(f.franchise_id)}">${esc(f.name)}</option>`)
    .join("");
  $("team").innerHTML += teamOpts;
  $("opp").innerHTML += teamOpts;
  $("year").innerHTML += [...idx.seasons].sort((a, b) => b - a).map((y) => `<option value="${y}">${y}</option>`).join("");
  const maxWeek = Math.max(...ctx.games.flatMap((g) => g.weeks));
  $("week").innerHTML += Array.from({ length: maxWeek }, (_, i) => `<option value="${i + 1}">Week ${i + 1}</option>`).join("");
  for (const k of RULES) {
    document.querySelector(`[data-rule="${k}"]`).insertAdjacentHTML(
      "beforeend",
      `<select aria-label="comparison"><option value="">any</option>${Object.entries(OPS)
        .map(([op, [label]]) => `<option value="${op}">${label}</option>`)
        .join("")}</select><input type="number" min="0" step="1" inputmode="numeric" aria-label="points"><span>pts</span>`,
    );
  }

  const form = $("query");
  form.addEventListener("change", submit);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submit();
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
