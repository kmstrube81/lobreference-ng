// Box scores page (port of data/raw/legacy/codepen/boxscores/src/script.js). Regular season only; playoff games get
// their own page (playoffboxscores, Phase 4b).
//
// Kept from the legacy page:
// - Season selector and a "Matchups: Week N" selector (script.js:539 insertWeeks).
// - A scorebug per game of the week: both teams with logo and final score, the loser dimmed (script.js:123
//   insertFinals), and a "Box Score" button; the selected game is highlighted.
// - The box score: away lineup on the left, home lineup on the right (same column order, not mirrored), one row per slot (QB, RB, WR, WR/TE,
//   TE, FLEX, FLEX, D/ST, K) with headshot, name, position and points; the home side ends with the HFA row
//   (index.html:225).
// Changed / fixed:
// - Slots come straight from the data, so the missing `break` after FLEX2 (audit §7 bug 6) can't recur, and 0-point
//   starts show 0 (bug 4).
// - The HFA row shows that game's home bonus (the legacy page showed the season's HFA for every game).
// - Winner is the data's `winner` (home team wins ties), not a score comparison.
// - Season, week and game are in the query string (?year=2024&week=3&game=640) so a box score can be linked.
// - A season in progress opens on its latest week (the legacy page always opened week 1).
// - Narrow screens stack the two lineups instead of squeezing them side by side.

import { boxscores, franchises, index, load, season } from "./data.js";
import { chrome, esc, param, seasonSelector, setParams, status, teamLabel } from "./common.js";

const SLOT_LABEL = { QB: "QB", RB: "RB", WR: "WR", WRTE: "WR/TE", TE: "TE", FLEX1: "FLEX", FLEX2: "FLEX", DST: "D/ST", K: "K" };

let ctx = {}; // {year, s, teams, names, images, weeks}

async function images() {
  const rows = await load("players/index.json");
  return Object.fromEntries(rows.map((p) => [p.player_id, p.image]));
}

function scorebug(g, active) {
  const side = (t) => {
    const lose = g.winner && g.winner !== t.franchise_id ? " losing" : "";
    return `<li class="bug-team${lose}">${teamLabel(ctx.teams[t.franchise_id], ctx.names[t.franchise_id])}<span class="bug-score">${t.final}</span></li>`;
  };
  return `<div class="scorebug${active ? " active" : ""}"><ul>${side(g.away)}${side(g.home)}</ul>
    <button type="button" data-game="${g.game_id}" aria-pressed="${active}">Box Score</button></div>`;
}

function lineup(t, home, placeholder) {
  const won = !ctx.game.winner || ctx.game.winner === t.franchise_id;
  const rows = t.starters
    .map((st) => {
      const p = st.player;
      const img = p ? ctx.images[p.player_id] || placeholder : placeholder;
      const who = p
        ? `<img class="headshot" src="${esc(img)}" alt=""><span class="player">${esc(p.name)}<span class="pos">${esc(p.position)}</span></span>`
        : '<span class="player empty">(empty)</span>';
      return `<tr><td class="slot">${SLOT_LABEL[st.slot] || esc(st.slot)}</td><td class="who"><div>${who}</div></td><td class="pts">${st.points ?? 0}</td></tr>`;
    })
    .join("");
  const hfa = home ? `<tr class="hfa"><td class="slot">HFA</td><td class="who"><div>Home-field advantage</div></td><td class="pts">${t.bonus ?? 0}</td></tr>` : "";
  return `<table class="lineup ${home ? "home" : "away"}${won ? "" : " lost"}">
    <thead><tr><th colspan="2"><div class="lineup-team">${teamLabel(ctx.teams[t.franchise_id], ctx.names[t.franchise_id], "logo-lg")}
      <span class="side">${home ? "Home" : "Away"}</span></div></th><th class="pts total">${t.final}</th></tr></thead>
    <tbody>${rows}${hfa}</tbody></table>`;
}

async function showGame(gameId, games, placeholder) {
  const g = games.find((x) => x.game_id === gameId) || games[0];
  ctx.game = g;
  for (const b of document.querySelectorAll("[data-game]")) {
    const on = Number(b.dataset.game) === g.game_id;
    b.setAttribute("aria-pressed", String(on));
    b.closest(".scorebug").classList.toggle("active", on);
  }
  document.getElementById("boxscore").innerHTML =
    `<h2>Week ${g.week ?? ctx.week}: ${esc(ctx.names[g.away.franchise_id])} at ${esc(ctx.names[g.home.franchise_id])}</h2>
     <div class="lineups">${lineup(g.away, false, placeholder)}${lineup(g.home, true, placeholder)}</div>`;
}

let renderId = 0;

async function render(year) {
  const mine = ++renderId;
  document.getElementById("scores").innerHTML = "";
  document.getElementById("boxscore").innerHTML = "";
  status("loading", "Loading games…");
  let s, teams, imgs, idx;
  try {
    [s, teams, imgs, idx] = await Promise.all([season(year), franchises(), images(), index()]);
  } catch (err) {
    status("error", `Couldn't load ${year} (${err.message}).`);
    return;
  }
  if (mine !== renderId) return;
  const weeks = s.weeks_played;
  document.getElementById("headline").textContent = `${year} Scoreboard`;
  const weekSel = document.getElementById("week");
  if (!weeks.length) {
    weekSel.innerHTML = "";
    status("error", `No ${year} games have been played yet.`);
    return;
  }
  weekSel.innerHTML = weeks.map((w) => `<option value="${w}">Week ${w}</option>`).join("");
  const asked = Number(param("week"));
  const week = weeks.includes(asked) ? asked : s.complete ? weeks[0] : weeks[weeks.length - 1];
  weekSel.value = String(week);
  ctx = { year, s, teams, images: imgs, week, names: Object.fromEntries(s.teams.map((t) => [t.franchise_id, t.team_name])) };

  let bs;
  try {
    bs = await boxscores(year, week);
  } catch (err) {
    status("error", `Couldn't load week ${week} (${err.message}).`);
    return;
  }
  if (mine !== renderId) return;
  const games = bs.games;
  const gameId = Number(param("game"));
  const selected = games.some((g) => g.game_id === gameId) ? gameId : games[0].game_id;
  document.getElementById("scores").innerHTML = games.map((g) => scorebug(g, g.game_id === selected)).join("");
  const placeholder = idx.images.placeholder;
  for (const b of document.querySelectorAll("[data-game]")) {
    b.addEventListener("click", () => {
      setParams({ year, week, game: b.dataset.game });
      showGame(Number(b.dataset.game), games, placeholder);
      document.getElementById("boxscore").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }
  await showGame(selected, games, placeholder);
  status("done");
}

async function main() {
  chrome();
  let year;
  try {
    year = await seasonSelector("year", render, ["game"]);
  } catch (err) {
    status("error", `Couldn't load the season list (${err.message}).`);
    return;
  }
  document.getElementById("week").addEventListener("change", (e) => {
    setParams({ year: document.getElementById("year").value, week: e.target.value, game: null });
    render(Number(document.getElementById("year").value));
  });
  render(year);
}

main();
