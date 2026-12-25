// Owner of the Year page (port of data/raw/legacy/codepen/awards-ooty/src/script.js).
//
// Kept from the legacy page:
// - "All Winners" (the default): one row per season with the owner, his team that season and its Finish (playoff
//   seed, the legacy standings rank), Record, Points For, Points Against and Div Record (script.js:102).
// - A season: the winner's card (team logo, owner, team name, 1st-place votes = 5-point votes) and line, then "Also
//   Receiving Votes" with place, 1st-place votes and each owner's team line (script.js:196 insertDetails).
// Changed / fixed:
// - The owner's team comes from the season's teams (`owner_ids`); the legacy page read each owner sheet's ownership
//   history field, which only exists in DATA_Owners_Index, so it threw (audit §7 bug 1).
// - The winner is the highest vote total and a tie means co-winners (decisions §3); places share a number on ties.
// - New: vote points, the champion flag, team links; the card shows the team logo (there are no owner photos; the
//   legacy page fell back to the placeholder). PF/PA are without the home bonus, as on the standings page.

import { index, load, season } from "./data.js";
import { esc } from "./common.js";
import { awardPage, coNote, firsts, ordinal, pts, ranked } from "./awards.js";

let ctx = {}; // {teams, owners, seasons: {year: season json}}

const record = (w, l) => (w === null || w === undefined ? "—" : `${w}-${l}`);

/** The owner's team that season and its standings row. */
function teamOf(year, ownerId) {
  const s = ctx.seasons[year];
  const t = s.teams.find((x) => ownerId && x.owner_ids.includes(ownerId));
  if (!t) return null;
  return { ...t, st: s.standings.find((r) => r.franchise_id === t.franchise_id), champ: s.champion === t.franchise_id, divs: !!s.divisions.a?.length };
}

function who(year, n, extra = "") {
  const t = teamOf(year, n.owner_id);
  const name = esc(ctx.owners[n.owner_id]?.name || n.nominee);
  const team = t ? `<a class="player-link" href="team.html?team=${encodeURIComponent(t.franchise_id)}"><span class="short">${esc(t.franchise_id)}</span></a>` : "";
  const logo = t && ctx.teams[t.franchise_id]?.logo ? `<img class="logo" src="${esc(ctx.teams[t.franchise_id].logo)}" alt="">` : "";
  return `<span class="who">${logo}<span class="team-name">${name}${extra} ${team}</span></span>`;
}

function line(year, n) {
  const t = teamOf(year, n.owner_id);
  const st = t?.st;
  const finish = st ? `${ordinal(st.seed)}${t.champ ? ' <span class="firsts">champion</span>' : ""}` : "—";
  return `<td>${finish}</td><td>${st ? record(st.wins, st.losses) : "—"}</td><td>${st ? st.pf_raw : "—"}</td><td>${st ? st.pa_raw : "—"}</td>
    <td class="opt">${st && t.divs ? record(st.div_wins, st.div_losses) : "—"}</td>`;
}

const LINE_HEAD = `<th>Finish</th><th>Record</th><th><span class="long">Points For</span><span class="abbr">PF</span></th>
  <th><span class="long">Points Against</span><span class="abbr">PA</span></th><th class="opt">Div Record</th>`;

function allWinners(awards) {
  const rows = awards
    .flatMap((a) =>
      a.winners.map((w) => {
        const n = a.nominees.find((x) => x.nominee === w);
        return `<tr><td><a class="player-link" href="?year=${a.season}" data-year="${a.season}">${a.season}</a></td>
          <td class="name">${who(a.season, n)}</td><td class="hide-sm">${pts(n.total)}</td>${line(a.season, n)}</tr>`;
      }),
    )
    .join("");
  return `<div class="table-wrap"><table class="stat-table award-table wrap"><thead><tr class="hed1"><th colspan="8">Owner of the Year</th></tr>
    <tr class="hed2"><th>Year</th><th class="name">Name</th><th class="hide-sm" title="vote points">Votes</th>${LINE_HEAD}</tr></thead>
    <tbody>${rows}</tbody></table></div>`;
}

function winnerCard(a, n) {
  const t = teamOf(a.season, n.owner_id);
  const logo = (t && ctx.teams[t.franchise_id]?.logo) || ctx.placeholder;
  const f = firsts(a, n.nominee);
  return `<section class="profile award-winner">
      <div class="profile-photo team-logo"><img src="${esc(logo)}" alt=""></div>
      <div class="profile-main">
        <h2>${esc(ctx.owners[n.owner_id]?.name || n.nominee)}</h2>
        <p class="note">${t ? `<a class="player-link" href="team.html?team=${encodeURIComponent(t.franchise_id)}">${esc(t.team_name)}</a>` : ""}</p>
        <p>${pts(n.total)} vote points · ${f} 1st-place vote${f === 1 ? "" : "s"}</p>
      </div>
      <table class="stat-table winner-line"><thead><tr class="hed1"><th colspan="5">${a.season} Regular Season</th></tr>
        <tr class="hed2">${LINE_HEAD}</tr></thead><tbody><tr>${line(a.season, n)}</tr></tbody></table>
    </section>`;
}

function seasonView(a) {
  const won = new Set(a.winners);
  const others = ranked(a).filter((n) => !won.has(n.nominee));
  const rows = others
    .map((n) => {
      const f = firsts(a, n.nominee);
      return `<tr><td>${ordinal(n.place)}</td><td class="name">${who(a.season, n, f ? ` <span class="firsts">(${f})</span>` : "")}</td>
        <td class="hide-sm">${pts(n.total)}</td>${line(a.season, n)}</tr>`;
    })
    .join("");
  const also = others.length
    ? `<div class="table-wrap"><table class="stat-table award-table wrap"><thead><tr class="hed1"><th colspan="8">Also Receiving Votes</th></tr>
      <tr class="hed2"><th>Place</th><th class="name">Name <span class="firsts">(1st-place votes)</span></th><th class="hide-sm" title="vote points">Votes</th>${LINE_HEAD}</tr></thead>
      <tbody>${rows}</tbody></table></div>`
    : "";
  return coNote(a) + a.winners.map((w) => winnerCard(a, a.nominees.find((n) => n.nominee === w))).join("") + also;
}

awardPage({
  code: "OOTY",
  title: "LOB Owner of the Year",
  note: "Voted by the owners after each season. Pick a year for the full vote.",
  prepare: async (rows) => {
    const [idx, owners, ...seasons] = await Promise.all([index(), load("owners.json"),
      ...rows.map((a) => season(a.season))]); // prettier-ignore
    ctx.teams = Object.fromEntries(idx.franchises.map((f) => [f.franchise_id, f]));
    ctx.placeholder = idx.images.placeholder;
    ctx.owners = Object.fromEntries(owners.map((o) => [o.owner_id, o]));
    ctx.seasons = Object.fromEntries(seasons.map((s) => [s.season, s]));
  },
  allView: allWinners,
  seasonView,
});
