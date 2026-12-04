// Shared box score pieces for the regular-season and playoff box score pages: headshots and the lineup table.

import { index, load } from "./data.js";
import { esc, teamLabel } from "./common.js";

export const SLOT_LABEL = { QB: "QB", RB: "RB", WR: "WR", WRTE: "WR/TE", TE: "TE", FLEX1: "FLEX", FLEX2: "FLEX", DST: "D/ST", K: "K" };

// Players with no Drive headshot use ESPN's public headshot CDN, hotlinked (Kasey, 2026-12-04); never copied into the
// repo. `espn_id` is ESPN's athlete id. If ESPN has no image either, the <img> falls back to the LOB placeholder.
const espnHeadshot = (id) => `https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${id}.png&w=96&h=70`;

/** player_id -> image URL (Drive image, else ESPN headshot), plus the placeholder path. */
export async function headshots() {
  const [rows, idx] = await Promise.all([load("players/index.json"), index()]);
  const src = {};
  for (const p of rows) src[p.player_id] = p.image || (p.espn_id > 0 ? espnHeadshot(p.espn_id) : null);
  return { src, placeholder: idx.images.placeholder };
}

/** <img> for a player's headshot, falling back to the placeholder if the image fails. */
export function headshot(shots, playerId) {
  const ph = esc(shots.placeholder);
  const url = shots.src[playerId] || shots.placeholder;
  return `<img class="headshot" src="${esc(url)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${ph}'">`;
}

/**
 * One team's lineup. side: {final, starters[]}; opts: {franchise (index row or null), name, sideLabel, lost, hfa}
 * (hfa: points shown in a last "HFA" row, or null for none).
 */
export function lineupTable(side, shots, opts) {
  const rows = side.starters
    .map((st) => {
      const p = st.player;
      const who = p
        ? `${headshot(shots, p.player_id)}<a class="player player-link" href="player.html?player=${encodeURIComponent(p.player_id)}">${esc(p.name)}</a><span class="pos">${esc(p.position)}</span>`
        : '<span class="player empty">(empty)</span>';
      return `<tr><td class="slot">${SLOT_LABEL[st.slot] || esc(st.slot)}</td><td class="who"><div>${who}</div></td><td class="pts">${st.points ?? 0}</td></tr>`;
    })
    .join("");
  const hfa =
    opts.hfa === null || opts.hfa === undefined
      ? ""
      : `<tr class="hfa"><td class="slot">HFA</td><td class="who"><div>Home-field advantage</div></td><td class="pts">${opts.hfa}</td></tr>`;
  return `<table class="lineup${opts.lost ? " lost" : ""}">
    <colgroup><col class="c-slot"><col><col class="c-pts"></colgroup>
    <thead><tr><th colspan="2"><div class="lineup-team">${teamLabel(opts.franchise, opts.name, "logo-lg")}
      <span class="side">${esc(opts.sideLabel)}</span></div></th><th class="pts total">${side.final}</th></tr></thead>
    <tbody>${rows}${hfa}</tbody></table>`;
}
