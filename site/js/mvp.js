// MVP page (port of data/raw/legacy/codepen/awards-mvp/src/script.js).
//
// Kept from the legacy page:
// - "All Winners" (the default): one row per season with the winner's position, name, the teams he started for and his
//   regular-season line (Points, Starts, Avg, Rank, PosRank) (script.js:97 insertTableRows).
// - A season: the winner's card (headshot, name, position, team names, number of 1st-place votes, i.e. 5-point
//   votes) and stat line, then "Also Receiving Votes" with each nominee's place, 1st-place votes and stat line
//   (script.js:187 insertDetails).
// Changed / fixed:
// - The winner is the highest vote total and a tie means co-winners (decisions §3); the legacy page kept whichever
//   tied player it saw first. Places share a number when vote totals tie.
// - New: each nominee's vote points, and links to the player pages. The season lives in ?year= (no year = all
//   winners).
// - Stat lines come from overview/{year}.json (the same numbers as the player table's season rows).

import { index, load } from "./data.js";
import { esc, nameHtml } from "./common.js";
import { headshot, headshots } from "./lineup.js";
import { awardPage, coNote, firsts, ordinal, pts, ranked } from "./awards.js";

let ctx = {}; // {teams, shots, ov: {year: overview}}

function line(year, pid) {
  return ctx.ov[year]?.players[pid] || null;
}

function who(year, n, extra = "") {
  const p = n.player_id ? line(year, n.player_id) : null;
  const teams = p?.teams.length ? `<span class="short">${p.teams.map(esc).join(", ")}</span>` : "";
  const name = n.player_id
    ? `<a class="player-link" href="player.html?player=${encodeURIComponent(n.player_id)}">${nameHtml(p?.name || n.nominee, p?.position)}</a>`
    : esc(n.nominee);
  return `<span class="who">${headshot(ctx.shots, n.player_id)}${name}${extra}${teams}</span>`;
}

function stats(p) {
  const v = (k) => (!p || p[k] === undefined ? "—" : k === "avg" ? p[k].toFixed(2) : p[k]);
  return ["points", "starts", "avg", "rank", "pos_rank"]
    .map((k) => `<td${k === "starts" || k === "pos_rank" ? ' class="hide-sm"' : ""}>${v(k)}</td>`)
    .join(""); // GS and PRk drop on phones
}

const STAT_HEAD = `<th>Pts</th><th class="hide-sm"><span class="long">Starts</span><span class="abbr">GS</span></th><th>Avg</th><th>Rk</th>
  <th class="hide-sm"><span class="long">PosRk</span><span class="abbr">PRk</span></th>`;

// ------------------------------------------------------------------ all winners
function allWinners(awards) {
  const rows = awards
    .flatMap((a) =>
      a.winners.map((w) => {
        const n = a.nominees.find((x) => x.nominee === w);
        const p = n.player_id ? line(a.season, n.player_id) : null;
        return `<tr><td><a class="player-link" href="?year=${a.season}" data-year="${a.season}">${a.season}</a></td>
          <td class="pos">${esc(p?.position || "")}</td><td class="name">${who(a.season, n)}</td><td>${pts(n.total)}</td>${stats(p)}</tr>`;
      }),
    )
    .join("");
  return `<div class="table-wrap"><table class="stat-table award-table"><thead><tr class="hed1"><th colspan="9">MVP Award</th></tr>
    <tr class="hed2"><th>Year</th><th class="pos">Pos</th><th class="name">Name</th><th title="vote points">Votes</th>${STAT_HEAD}</tr></thead>
    <tbody>${rows}</tbody></table></div>`;
}

// ------------------------------------------------------------------ one season
function winnerCard(a, n) {
  const p = n.player_id ? line(a.season, n.player_id) : null;
  const img = ctx.shots.src[n.player_id] || ctx.shots.placeholder;
  const teams = (p?.teams || []).map((c) => ctx.teams[c]?.name || c).join(", ");
  const f = firsts(a, n.nominee);
  return `<section class="profile award-winner">
      <div class="profile-photo"><img src="${esc(img)}" alt="" onerror="this.onerror=null;this.src='${esc(ctx.shots.placeholder)}'"></div>
      <div class="profile-main">
        <h2><span class="pos">${esc(p?.position || "")}</span> ${n.player_id ? `<a class="player-link" href="player.html?player=${encodeURIComponent(n.player_id)}">${nameHtml(p?.name || n.nominee, p?.position)}</a>` : esc(n.nominee)}</h2>
        <p class="note">${esc(teams)}</p>
        <p>${pts(n.total)} vote points · ${f} 1st-place vote${f === 1 ? "" : "s"}</p>
      </div>
      <table class="stat-table winner-line"><thead><tr class="hed1"><th colspan="5">${a.season} Regular Season</th></tr>
        <tr class="hed2">${STAT_HEAD}</tr></thead><tbody><tr>${stats(p)}</tr></tbody></table>
    </section>`;
}

function season(a) {
  const won = new Set(a.winners);
  const others = ranked(a).filter((n) => !won.has(n.nominee));
  const rows = others
    .map((n) => {
      const f = firsts(a, n.nominee);
      const p = n.player_id ? line(a.season, n.player_id) : null;
      return `<tr><td>${ordinal(n.place)}</td><td class="pos">${esc(p?.position || "")}</td>
        <td class="name">${who(a.season, n, f ? ` <span class="firsts">(${f})</span>` : "")}</td><td>${pts(n.total)}</td>${stats(p)}</tr>`;
    })
    .join("");
  const also = others.length
    ? `<div class="table-wrap"><table class="stat-table award-table"><thead><tr class="hed1"><th colspan="9">Also Receiving Votes</th></tr>
      <tr class="hed2"><th>Place</th><th class="pos">Pos</th><th class="name">Name <span class="firsts">(1st-place votes)</span></th><th title="vote points">Votes</th>${STAT_HEAD}</tr></thead>
      <tbody>${rows}</tbody></table></div>`
    : "";
  return coNote(a) + a.winners.map((w) => winnerCard(a, a.nominees.find((n) => n.nominee === w))).join("") + also;
}

// ------------------------------------------------------------------ page
awardPage({
  code: "MVP",
  title: "League of Brothers MVP",
  note: "Voted by the owners after each season. Pick a year for the full vote.",
  prepare: async (rows) => {
    let idx;
    [ctx.shots, idx] = await Promise.all([headshots(), index()]);
    ctx.teams = Object.fromEntries(idx.franchises.map((f) => [f.franchise_id, f]));
    const ovs = await Promise.all(rows.map((a) => load(`overview/${a.season}.json`)));
    ctx.ov = Object.fromEntries(ovs.map((o) => [o.season, o]));
  },
  allView: allWinners,
  seasonView: season,
});
