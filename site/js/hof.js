// Hall of Fame page (port of data/raw/legacy/codepen/hall-of-fame/src/script.js).
//
// Kept from the legacy page:
// - "HOF Class of <year>": a card per inductee with headshot, name, position, the teams he started for, his vote
//   count, career regular-season stats per team plus a Total row (Points, Starts, Avg, Rank, PosRank), and the
//   induction blurb (script.js:231 buildBios).
// - "Also Receiving Votes": votes, position, name and career totals for nominees who fell short (script.js:345).
// - Induction needs the vote threshold (decisions §3: 4 for 2012–2019, 6 from 2020; `threshold` in awards.json).
// Changed / fixed:
// - The page opens the newest class; the legacy page always opened 2016 (script.js:851).
// - The inductees are stacked cards instead of a one-at-a-time carousel, so a whole class shows on a phone without
//   tapping through. A class with no inductee (2017) says so.
// - New: "All Inductees" (?year=all), every inductee by class with his career line; vote counts out of the
//   threshold; player and team links; each inductee's award badges, as on his player page (playerprofile
//   script.js:536). Stats are the player table's (player_stats/reg.json): team rows rank him among
//   that franchise's players, the Total row among all players.

import { index, load, player } from "./data.js";
import { esc, nameHtml } from "./common.js";
import { headshot, headshots } from "./lineup.js";
import { awardPage, badges } from "./awards.js";

let ctx = {}; // {stats: {pid: player_stats row}, teams, shots, badges: {pid: [{season, award}]}}

const STAT_HEAD = `<th>Pts</th><th class="hide-sm"><span class="long">Starts</span><span class="abbr">GS</span></th><th>Avg</th><th>Rk</th>
  <th class="hide-sm"><span class="long">PosRk</span><span class="abbr">PRk</span></th>`;

function cells(r) {
  const v = (k) => (!r || r[k] === undefined ? "—" : k === "avg" ? r[k].toFixed(2) : r[k]);
  return ["points", "starts", "avg", "rank", "pos_rank"]
    .map((k) => `<td${k === "starts" || k === "pos_rank" ? ' class="hide-sm"' : ""}>${v(k)}</td>`)
    .join(""); // GS and PRk drop on phones
}

/** `short`: a table cell ("J. Gibbs" on phones); the inductee's card always shows the full name. */
const playerLink = (pid, name, position = "", short = false) =>
  pid
    ? `<a class="player-link" href="player.html?player=${encodeURIComponent(pid)}">${short ? nameHtml(name, position) : esc(name)}</a>`
    : esc(name);

/** Franchises he started for, most points first. */
const franchisesOf = (s) => Object.entries(s?.franchises || {}).sort((a, b) => b[1].points - a[1].points);

function card(a, n) {
  const s = ctx.stats[n.player_id];
  const img = ctx.shots.src[n.player_id] || ctx.shots.placeholder;
  const teams = franchisesOf(s);
  const blurb = a.votes.find((v) => v.nominee === n.nominee && v.blurb)?.blurb;
  const rows = teams
    .map(([code, r]) => {
      const f = ctx.teams[code];
      const logo = f?.logo ? `<img class="logo" src="${esc(f.logo)}" alt="">` : "";
      return `<tr><td class="name"><a class="player-link team-link" href="team.html?team=${encodeURIComponent(code)}"><span>${logo}<span class="team-name">${esc(f?.name || code)}</span></span></a></td>${cells(r)}</tr>`;
    })
    .join("");
  return `<section class="hof-card">
      <div class="profile award-winner">
        <div class="profile-photo"><img src="${esc(img)}" alt="" onerror="this.onerror=null;this.src='${esc(ctx.shots.placeholder)}'"></div>
        <div class="profile-main">
          <h2><span class="pos">${esc(s?.position || "")}</span> ${playerLink(n.player_id, s?.name || n.nominee)}</h2>
          <p class="note">${teams.map(([c]) => esc(ctx.teams[c]?.name || c)).join(", ")}</p>
          <p>${n.total} votes (${a.threshold} needed)</p>
          ${badges(ctx.badges[n.player_id]) ? `<div class="hof-badges">${badges(ctx.badges[n.player_id])}</div>` : ""}
        </div>
      </div>
      <div class="table-wrap"><table class="stat-table award-table wrap"><thead><tr class="hed1"><th colspan="6">Career Stats</th></tr>
        <tr class="hed2"><th class="name">Team</th>${STAT_HEAD}</tr></thead>
        <tbody>${rows}<tr class="total"><td class="name">Total</td>${cells(s?.all)}</tr></tbody></table></div>
      ${blurb ? `<p class="hof-blurb">${esc(blurb)}</p>` : ""}
    </section>`;
}

function nameCell(n) {
  const s = ctx.stats[n.player_id];
  return `<td class="pos">${esc(s?.position || "")}</td><td class="name"><span class="who">${headshot(ctx.shots, n.player_id)}${playerLink(n.player_id, s?.name || n.nominee, s?.position, true)}</span></td>`;
}

function seasonView(a) {
  const won = new Set(a.winners);
  const inducted = a.nominees.filter((n) => won.has(n.nominee));
  const others = a.nominees.filter((n) => !won.has(n.nominee)).sort((x, y) => y.total - x.total);
  const head = inducted.length
    ? inducted.map((n) => card(a, n)).join("")
    : `<p class="note">No one reached the ${a.threshold} votes needed for the Class of ${a.season}.</p>`;
  const also = others.length
    ? `<div class="table-wrap"><table class="stat-table award-table"><thead><tr class="hed1"><th colspan="8">Also Receiving Votes</th></tr>
      <tr class="hed2"><th>Votes</th><th class="pos">Pos</th><th class="name">Name</th>${STAT_HEAD}</tr></thead>
      <tbody>${others.map((n) => `<tr><td>${n.total}</td>${nameCell(n)}${cells(ctx.stats[n.player_id]?.all)}</tr>`).join("")}</tbody></table></div>`
    : "";
  return `<p class="note">Induction needs ${a.threshold} votes.</p>${head}${also}`;
}

function allView(awards) {
  const rows = awards
    .flatMap((a) =>
      a.nominees
        .filter((n) => a.winners.includes(n.nominee))
        .map((n) => `<tr><td><a class="player-link" href="?year=${a.season}" data-year="${a.season}">${a.season}</a></td>${nameCell(n)}<td>${n.total}</td>${cells(ctx.stats[n.player_id]?.all)}</tr>`),
    )
    .join("");
  return `<div class="table-wrap"><table class="stat-table award-table"><thead><tr class="hed1"><th colspan="9">LOB Hall of Fame</th></tr>
    <tr class="hed2"><th>Class</th><th class="pos">Pos</th><th class="name">Name</th><th>Votes</th>${STAT_HEAD}</tr></thead>
    <tbody>${rows}</tbody></table></div>`;
}

awardPage({
  code: "HOF",
  title: "LOB Hall of Fame",
  heading: (year) => `LOB Hall of Fame Class of ${year}`,
  note: "Every inductee, by class, with his career regular-season line. Pick a class for the vote.",
  latest: true,
  prepare: async (awards) => {
    let idx, rows, profiles;
    const ids = [...new Set(awards.flatMap((a) => a.nominees.filter((n) => n.player_id && a.winners.includes(n.nominee)).map((n) => n.player_id)))];
    [ctx.shots, idx, rows, profiles] = await Promise.all([
      headshots(),
      index(),
      load("player_stats/reg.json"),
      Promise.all(ids.map((id) => player(id))),
    ]);
    ctx.badges = Object.fromEntries(profiles.map((p, i) => [ids[i], p.awards]));
    ctx.teams = Object.fromEntries(idx.franchises.map((f) => [f.franchise_id, f]));
    ctx.stats = Object.fromEntries(rows.map((r) => [r.player_id, r]));
  },
  allView,
  seasonView,
});
