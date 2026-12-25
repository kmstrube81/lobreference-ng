// Season Overview page (port of data/raw/legacy/codepen/overview/src/script.js), the site's home page.
//
// Kept from the legacy page:
// - Season selector, newest season by default (script.js:1730 go).
// - The Becker Bowl score bug ("Becker Bowl <year − 2010 in Roman numerals>", script.js:293), with both legs of a
//   two-week final; with no playoff games yet, the latest week's games instead (script.js:217 insertFinals).
// - Award panels: MVP (his season line: Points, Starts, Avg, Rank, PosRank; script.js:508), Owner of the Year (team,
//   finish, record, PF, PA, division record; script.js:669), Baker Mayfield Award (every nominee's season line and
//   drafting team; script.js:955) and Jay Cutler Award (winner and blurb; script.js:837).
// - Team budgets when the season has no awards yet (script.js:1123), the season's top 20 scorers (script.js:1257,
//   tied points share a rank) and the full standings (script.js:87).
// Changed / fixed:
// - Owner of the Year reads the owner's team from the season's teams (the legacy panel read a field that doesn't
//   exist and threw, audit §7 bug 1). Finish is the playoff seed, as the legacy standings rank was.
// - Ties for an award show every winner. New: the Kareem Hunt Rookie of the Year panel (2025+), vote totals,
//   the champion's name above the score bug, and links to box scores, players and teams.
// - Top scorers stay as in the legacy list: what each player scored for each team (a traded player can appear once per
//   team; Kasey, 2026-12-05), ranked by points with ties sharing a rank, ties at 20th all shown.
// - Standings are in playoff-seed order (Constitution tiebreakers, as on the standings page).

import { boxscores, franchises, index, load, playoffs, season } from "./data.js";
import { chrome, esc, seasonSelector, status, teamLabel } from "./common.js";
import { headshot, headshots } from "./lineup.js";

let ctx = {}; // {idx, teams, shots, owners, awards, year, s, ov, names}

const ROMAN = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"],
  [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]; // prettier-ignore
function roman(n) {
  let out = "";
  for (const [v, r] of ROMAN) for (; n >= v; n -= v) out += r;
  return out;
}

function ordinal(n) {
  const t = n % 100;
  const s = t >= 11 && t <= 13 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th";
  return `${n}${s}`;
}

const record = (w, l) => (w === null || w === undefined ? "—" : `${w}-${l}`);
const teamLink = (code, label) => `<a class="player-link team-link" href="team.html?team=${encodeURIComponent(code)}">${label}</a>`;
/** Standings cell: the code sits inside the name, so it follows the last word when a name wraps on a phone. */
const standingsCell = (code) => {
  const f = ctx.teams[code];
  const logo = f?.logo ? `<img class="logo" src="${esc(f.logo)}" alt="">` : "";
  return teamLink(code, `<span>${logo}<span class="team-name">${esc(ctx.names[code] || code)} <span class="short">${esc(code)}</span></span></span>`);
};
const teamCell = (code) => teamLink(code, `<span>${teamLabel(ctx.teams[code], ctx.names[code] || code)}<span class="short">${esc(code)}</span></span>`);

/** "Jahmyr Gibbs" on wide screens, "J. Gibbs" on phones (CSS swaps them); a defense or one-word name stays whole. */
function nameHtml(name, position) {
  const parts = String(name).split(" ");
  const short = position === "DST" || parts.length < 2 ? name : `${parts[0][0]}. ${parts.slice(1).join(" ")}`;
  return `<span class="nm-full">${esc(name)}</span><span class="nm-short">${esc(short)}</span>`;
}

function playerName(pid, fallback = "") {
  const p = ctx.ov.players[pid];
  if (!p) return esc(fallback);
  const teams = p.teams.length ? `<span class="short">${p.teams.map(esc).join(", ")}</span>` : "";
  return `<span class="who">${headshot(ctx.shots, pid)}<a class="player-link" href="player.html?player=${encodeURIComponent(pid)}">${nameHtml(p.name, p.position)}</a>${teams}</span>`;
}

const STAT_HEAD = `<th class="pos">Pos</th><th class="name">Name</th><th>Pts</th><th><span class="long">Starts</span><span class="abbr">GS</span></th>
  <th>Avg</th><th>Rk</th><th><span class="long">PosRk</span><span class="abbr">PRk</span></th>`;

function statRow(pid, extra = "") {
  const p = ctx.ov.players[pid] || {};
  const v = (k) => (p[k] === undefined ? "—" : k === "avg" ? p[k].toFixed(2) : p[k]);
  return `<td class="pos">${esc(p.position || "")}</td><td class="name">${playerName(pid)}${extra}</td><td>${v("points")}</td>
    <td>${v("starts")}</td><td>${v("avg")}</td><td>${v("rank")}</td><td>${v("pos_rank")}</td>`;
}

function panel(title, head, body, cols, cls = "") {
  return `<table class="stat-table ov-panel${cls ? ` ${cls}` : ""}"><thead><tr class="hed1"><th colspan="${cols}">${esc(title)}</th></tr>
    ${head ? `<tr class="hed2">${head}</tr>` : ""}</thead><tbody>${body}</tbody></table>`;
}

// ------------------------------------------------------------------ games
function bugRow(code, seed, legs, total, lost) {
  const legCells = legs.length > 1 ? legs.map((x) => `<span class="leg">${x}</span>`).join("") : "";
  const label = `${seed ? `${seed}. ` : ""}${ctx.names[code] || code}`;
  return `<li class="bug-team${lost ? " losing" : ""}">${teamLabel(ctx.teams[code], label)}${legCells}<span class="bug-score">${total}</span></li>`;
}

async function championship() {
  if (!ctx.idx.playoff_seasons.includes(ctx.year)) return null;
  const p = await playoffs(ctx.year);
  const m = p.matchups.find((x) => x.type_code === 1);
  if (!m) return null;
  const games = m.game_ids.map((id) => p.games.find((g) => g.game_id === id));
  const legs = (side) => games.map((g) => g[side].final);
  const weeks = m.weeks.length > 1 ? `Weeks ${m.weeks.join("–")}` : `Week ${m.weeks[0]}`;
  const champ = m.winner ? `<p class="champion">Champion: ${teamCell(m.winner)}</p>` : "";
  return `${champ}<a class="scorebug playoff bug-link" href="playoffs.html?year=${ctx.year}&game=${m.game_ids[0]}">
    <div class="bug-title">Becker Bowl ${roman(ctx.year - 2010)}<span>${weeks}</span></div>
    <div class="bug-body"><ul>${bugRow(m.away, m.away_seed, legs("away"), m.away_total, m.winner && m.winner !== m.away)}
    ${bugRow(m.home, m.home_seed, legs("home"), m.home_total, m.winner && m.winner !== m.home)}</ul></div></a>`;
}

async function latestWeek() {
  const week = ctx.s.weeks_played[ctx.s.weeks_played.length - 1];
  if (!week) return '<p class="note">No games played yet.</p>';
  const bs = await boxscores(ctx.year, week);
  return bs.games
    .map((g) => {
      const side = (t) => bugRow(t.franchise_id, null, [], t.final, g.winner && g.winner !== t.franchise_id);
      return `<a class="scorebug playoff bug-link" href="boxscores.html?year=${ctx.year}&week=${week}&game=${g.game_id}">
        <div class="bug-title">Week ${week}</div><div class="bug-body"><ul>${side(g.away)}${side(g.home)}</ul></div></a>`;
    })
    .join("");
}

// ------------------------------------------------------------------ awards
const award = (code) => ctx.awards.find((a) => a.season === ctx.year && a.award === code);
const votesOf = (a, name) => a.nominees.find((n) => n.nominee === name);
const votesNote = (n) => (n ? `<span class="votes">${n.total} pt${n.total === 1 ? "" : "s"} · ${n.votes} vote${n.votes === 1 ? "" : "s"}</span>` : "");

function playerAward(code, title) {
  const a = award(code);
  if (!a || !a.winners.length) return "";
  const body = a.winners
    .map((w) => {
      const n = votesOf(a, w);
      return `<tr>${n?.player_id ? statRow(n.player_id, votesNote(n)) : `<td></td><td class="name" colspan="6">${esc(w)}</td>`}</tr>`;
    })
    .join("");
  return panel(`${ctx.year} ${title}`, STAT_HEAD, body, 7);
}

function ootyPanel() {
  const a = award("OOTY");
  if (!a || !a.winners.length) return "";
  const rows = a.winners.map((w) => {
    const n = votesOf(a, w);
    const owner = ctx.owners[n?.owner_id];
    const team = ctx.s.teams.find((t) => n?.owner_id && t.owner_ids.includes(n.owner_id));
    const st = team && ctx.s.standings.find((r) => r.franchise_id === team.franchise_id);
    const logo = team && ctx.teams[team.franchise_id]?.logo ? `<img class="logo" src="${esc(ctx.teams[team.franchise_id].logo)}" alt="">` : "";
    const name = `<span class="who">${logo}${esc(owner?.name || w)}${team ? `<span class="short">${esc(team.franchise_id)}</span>` : ""}</span>${votesNote(n)}`;
    return `<tr><td class="name">${name}</td><td>${st ? ordinal(st.seed) : "—"}</td><td>${st ? record(st.wins, st.losses) : "—"}</td>
      <td>${st ? st.pf_raw : "—"}</td><td>${st ? st.pa_raw : "—"}</td><td class="opt">${st && ctx.s.divisions.a?.length ? record(st.div_wins, st.div_losses) : "—"}</td></tr>`;
  });
  const head = `<th class="name">Name</th><th>Finish</th><th>Record</th><th><span class="long">Points For</span><span class="abbr">PF</span></th>
    <th><span class="long">Points Against</span><span class="abbr">PA</span></th><th class="opt">Div Record</th>`;
  return panel(`${ctx.year} Owner of the Year`, head, rows.join(""), 6);
}

function bakerPanel(draft) {
  const a = award("BAKER");
  if (!a || !a.nominees.length) return "";
  const won = new Set(a.winners);
  const body = [...a.nominees]
    .sort((x, y) => y.total - x.total)
    .map((n) => {
      if (!n.player_id) return `<tr><td></td><td class="name" colspan="6">${esc(n.nominee)}</td></tr>`;
      const d = draft.find((t) => t.party_b_players.includes(n.player_id));
      const verb = { Auction: "drafted", Keeper: "kept", Rookie: "rookie pick", Portal: "won in the portal" }[d?.party_b];
      const how = d ? `<span class="votes">${verb} by ${esc(d.party_a)} for $${(d.party_a_cash || 0) - (d.party_b_cash || 0)}</span>` : "";
      return `<tr class="${won.has(n.nominee) ? "winner" : ""}">${statRow(n.player_id, how)}</tr>`;
    })
    .join("");
  return panel(`${ctx.year} Baker Mayfield Award (Draft Dud)`, STAT_HEAD, body, 7);
}

function cutlerPanel() {
  const a = award("CUTLER");
  if (!a || !a.winners.length) return "";
  const body = a.winners
    .map((w) => {
      const n = votesOf(a, w);
      const blurb = a.votes.find((v) => v.nominee === w && v.blurb)?.blurb || "";
      const who = n?.player_id && ctx.ov.players[n.player_id] ? playerName(n.player_id) : `<span class="who">${headshot(ctx.shots, null)}${esc(w)}</span>`;
      return `<tr><td class="name cutler">${who}</td><td class="blurb">${esc(blurb)}</td></tr>`;
    })
    .join("");
  return panel(`${ctx.year} Jay Cutler Award`, "", body, 2);
}

function budgetsPanel(tx) {
  if (!tx) return "";
  const rows = ctx.s.teams
    .map((t) => [t.franchise_id, tx.budgets[t.franchise_id]?.end ?? 0])
    .sort((a, b) => b[1] - a[1])
    .map(([code, cash]) => `<tr><td class="name">${teamCell(code)}</td><td>$${cash}</td></tr>`)
    .join("");
  return panel("Team Budgets", '<th class="name">Team</th><th>Cash</th>', rows, 2);
}

// ------------------------------------------------------------------ top scorers, standings
function topScorers() {
  const body = ctx.ov.top_scorers
    .map((r) => {
      const p = ctx.ov.players[r.player_id];
      const who = `<span class="who">${headshot(ctx.shots, r.player_id)}<a class="player-link" href="player.html?player=${encodeURIComponent(r.player_id)}">${nameHtml(p.name, p.position)}</a><span class="short">${esc(r.team)}</span></span>`;
      return `<tr><td class="rank">${r.rank}</td><td class="pos">${esc(p.position)}</td><td class="name">${who}</td>
        <td>${r.points}</td><td>${r.starts}</td><td>${r.avg.toFixed(2)}</td></tr>`;
    })
    .join("");
  const head = `<th class="rank">Rk</th><th class="pos">Pos</th><th class="name">Name</th><th>Pts</th>
    <th><span class="long">Starts</span><span class="abbr">GS</span></th><th>Avg</th>`;
  return panel(`${ctx.year} Top Scorers`, head, body || '<tr><td colspan="6">No games played yet.</td></tr>', 6);
}

function standingsTable() {
  const divs = ctx.s.divisions.a?.length;
  const body = ctx.s.standings
    .map(
      (r) => `<tr><td class="rank">${r.seed}</td><td class="name">${standingsCell(r.franchise_id)}</td><td>${record(r.wins, r.losses)}</td>
      <td>${r.pf_raw}</td><td>${r.pa_raw}</td><td class="opt">${divs ? record(r.div_wins, r.div_losses) : "—"}</td>
      <td class="opt">${record(r.home_wins, r.home_losses)}</td><td class="opt">${record(r.away_wins, r.away_losses)}</td></tr>`,
    )
    .join("");
  const head = `<th class="rank">Rank</th><th class="name">Team Name</th><th>Record</th><th><span class="long">Points For</span><span class="abbr">PF</span></th>
    <th><span class="long">Points Against</span><span class="abbr">PA</span></th><th class="opt">Div Record</th><th class="opt">Home Record</th><th class="opt">Road Record</th>`;
  return panel(ctx.s.complete ? "Final Standings" : "Standings", head, body, 8, "standings");
}

// ------------------------------------------------------------------ page
async function render(year) {
  ctx.year = year;
  status("loading", `Loading ${year}…`);
  for (const id of ["games", "left", "right", "standings"]) document.getElementById(id).innerHTML = "";
  let tx = null;
  try {
    [ctx.s, ctx.ov] = await Promise.all([season(year), load(`overview/${year}.json`)]);
    if (ctx.idx.transaction_seasons.includes(year)) tx = await load(`transactions/${year}.json`);
    ctx.names = Object.fromEntries(ctx.s.teams.map((t) => [t.franchise_id, t.team_name]));
    document.getElementById("games").innerHTML = (await championship()) || (await latestWeek());
  } catch (err) {
    status("error", `Couldn't load the ${year} season (${err.message}).`);
    return;
  }
  document.getElementById("headline").textContent = `${year} Season Overview`;
  const last = ctx.s.weeks_played[ctx.s.weeks_played.length - 1];
  document.getElementById("note").textContent = ctx.s.complete ? "" : last ? `Season in progress: through week ${last}.` : "Season not started.";
  const draft = tx ? tx.transactions.filter((t) => ["Auction", "Keeper", "Rookie", "Portal"].includes(t.party_b)) : [];
  const panels = [playerAward("MVP", "MVP"), ootyPanel(), playerAward("ROOKIE", "Kareem Hunt Rookie of the Year"), bakerPanel(draft), cutlerPanel()].filter(Boolean);
  document.getElementById("left").innerHTML = panels.length ? panels.join("") : budgetsPanel(tx);
  document.getElementById("right").innerHTML = topScorers();
  document.getElementById("standings").innerHTML = standingsTable();
  status("done");
}

async function main() {
  chrome();
  try {
    let owners;
    [ctx.idx, ctx.teams, ctx.shots, ctx.awards, owners] = await Promise.all([index(), franchises(), headshots(), load("awards.json"), load("owners.json")]);
    ctx.owners = Object.fromEntries(owners.map((o) => [o.owner_id, o]));
  } catch (err) {
    status("error", `Couldn't load the site index (${err.message}).`);
    return;
  }
  render(await seasonSelector("year", render));
}

main();
