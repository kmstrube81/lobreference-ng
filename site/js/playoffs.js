// Playoffs page (port of data/raw/legacy/codepen/playoffboxscores/src/script.js).
//
// Kept from the legacy page:
// - Season selector, "{year} Playoffs" headline, and a Box Score / Bracket toggle (index.html:12).
// - Scorebugs in the legacy order (script.js:109 insertFinals): Championship, Wild Card, Third Place, Fifth Place,
//   Consolation Semi-Final, Seventh Place, Pro Bowl; each titled, with "seed. team" and the final score. A two-week
//   game shows both weeks and the total (script.js:205).
// - Box score: away and home lineups with headshots and points, the home side ending with its HFA row.
// - Bracket: the championship bracket (semifinals when there are any → final → champion), third place, the
//   consolation bracket (consolation semifinals when there are any → fifth place) and seventh place (script.js:866).
// Changed / fixed:
// - Results, totals and winners come from the build (build/derived.py matchups): a tie goes to the home team
//   (decisions §3). The legacy bracket broke every tie with the *championship* game's seeds (audit §7 bug 5) and the
//   "wild cards, no consolation" branch printed the away score for the home team.
// - A two-week game's box score shows each week's lineups (the legacy page assumed the same nine players both weeks).
// - The Futures Game is listed after the Pro Bowl (both exhibitions; they count toward nothing, decisions §3).
// - Season, view and game are in the query string (?year=2024&view=bracket, ?year=2024&game=97).
// - Only seasons with playoff games are offered (index.json `playoff_seasons`).

import { franchises, index, playoffs, season } from "./data.js";
import { chrome, esc, param, seasonSelector, setParams, status, teamLabel } from "./common.js";
import { headshots, lineupTable } from "./lineup.js";

const ORDER = [1, 2, 3, 5, 6, 7, 0, 8];
const TITLE = { 1: "Championship", 2: "Wild Card", 3: "Third Place", 5: "Fifth Place", 6: "Consolation Semi-Final",
  7: "Seventh Place", 0: "Pro Bowl", 8: "Futures Game" };
// Exhibition sides (docs/schema.md, playoff_games.exhibition_id).
const EXHIBITION = { BONE: "Boneheads", KNUCK: "Knuckleheads", ORIG: "Originalists", EXP: "Expansionists" };
const VIEWS = ["boxscore", "bracket"];

let ctx = {}; // {year, data, teams, names, shots}

const nameOf = (code) => ctx.names[code] || EXHIBITION[code] || code;
const seedOf = (seed) => (seed === null || seed === undefined ? "" : `${seed}. `);

function scorebug(m, active) {
  const games = m.game_ids.map((id) => ctx.data.games.find((g) => g.game_id === id));
  const row = (code, seed, total, side) => {
    const lose = m.winner && m.winner !== code ? " losing" : "";
    const legs = games.length > 1 ? games.map((g) => `<span class="leg">${g[side].final}</span>`).join("") : "";
    return `<li class="bug-team${lose}">${teamLabel(ctx.teams[code], `${seedOf(seed)}${nameOf(code)}`)}${legs}<span class="bug-score">${total}</span></li>`;
  };
  const weeks = m.weeks.length > 1 ? `Weeks ${m.weeks.join("–")}` : `Week ${m.weeks[0]}`;
  return `<div class="scorebug playoff${active ? " active" : ""}">
    <div class="bug-title">${esc(TITLE[m.type_code] || m.type)}<span>${weeks}</span></div>
    <div class="bug-body"><ul>${row(m.away, m.away_seed, m.away_total, "away")}${row(m.home, m.home_seed, m.home_total, "home")}</ul>
    <button type="button" data-game="${m.game_ids[0]}" aria-pressed="${active}">Box Score</button></div></div>`;
}

function boxscore(m) {
  const games = m.game_ids.map((id) => ctx.data.games.find((g) => g.game_id === id));
  const legs = games
    .map((g, i) => {
      const lost = (code) => Boolean(m.winner) && m.winner !== code;
      const side = (t, home) =>
        lineupTable(t, ctx.shots, {
          franchise: ctx.teams[t.side],
          name: `${seedOf(t.seed)}${nameOf(t.side)}`,
          sideLabel: home ? "Home" : "Away",
          lost: lost(t.side),
          hfa: home && !g.exhibition ? (t.hfa ?? 0) : null,
        });
      const head = games.length > 1 ? `<h3>Week ${g.week} (week ${i + 1} of ${games.length})</h3>` : "";
      return `${head}<div class="lineups">${side(g.away, false)}${side(g.home, true)}</div>`;
    })
    .join("");
  const total =
    games.length > 1
      ? `<p class="note">Two-week total: ${esc(nameOf(m.away))} ${m.away_total}, ${esc(nameOf(m.home))} ${m.home_total}.</p>`
      : "";
  const tie = m.decided_by && m.decided_by.startsWith("tie") ? `<p class="note">Tied; the home team wins ties.</p>` : "";
  return `<h2>${esc(TITLE[m.type_code] || m.type)}: ${esc(nameOf(m.away))} at ${esc(nameOf(m.home))}</h2>${total}${tie}${legs}`;
}

function bracketGame(m) {
  const line = (code, seed, total) =>
    `<li class="${m.winner === code ? "winner" : ""}">${teamLabel(ctx.teams[code], `${seedOf(seed)}${nameOf(code)}`)}<span class="bug-score">${total}</span></li>`;
  return `<ul class="bracket-game">${line(m.away, m.away_seed, m.away_total)}${line(m.home, m.home_seed, m.home_total)}</ul>`;
}

/** One bracket: rounds = [[matchups], ...] left to right; the last round's winner is shown as `result`. */
function bracket(title, rounds, result) {
  rounds = rounds.filter((r) => r.length);
  if (!rounds.length) return "";
  const last = rounds[rounds.length - 1][0];
  const roundTitle = (r) => (rounds.length > 1 ? `<div class="round-title">${esc(TITLE[r[0].type_code])}</div>` : "");
  const cols = rounds.map((r) => `<div class="round">${roundTitle(r)}${r.map(bracketGame).join("")}</div>`).join("");
  const champ = last.winner
    ? `<div class="round result"><div class="round-title">${esc(result)}</div><div class="result-team">${teamLabel(ctx.teams[last.winner], nameOf(last.winner), "logo-lg")}</div></div>`
    : "";
  return `<section class="bracket"><h2>${esc(title)}</h2><div class="rounds">${cols}${champ}</div></section>`;
}

function brackets(ms) {
  const of = (code) => ms.filter((m) => m.type_code === code);
  return [
    bracket("Championship", [of(2), of(1)], "Champion"),
    bracket("Third Place", [of(3)], "Third Place"),
    bracket(of(6).length ? "Consolation Bracket" : "Fifth Place", [of(6), of(5)], "Fifth Place"),
    bracket("Seventh Place", [of(7)], "Seventh Place"),
  ].join("");
}

let renderId = 0;

async function render(year) {
  const mine = ++renderId;
  const out = document.getElementById("playoffs");
  out.innerHTML = "";
  status("loading", "Loading playoffs…");
  let data, s, teams, shots;
  try {
    [data, s, teams, shots] = await Promise.all([playoffs(year), season(year), franchises(), headshots()]);
  } catch (err) {
    status("error", `Couldn't load the ${year} playoffs (${err.message}).`);
    return;
  }
  if (mine !== renderId) return;
  ctx = { year, data, teams, shots, names: Object.fromEntries(s.teams.map((t) => [t.franchise_id, t.team_name])) };

  const view = VIEWS.includes(param("view")) ? param("view") : "boxscore";
  for (const b of document.querySelectorAll("[data-view]")) b.setAttribute("aria-pressed", String(b.dataset.view === view));
  document.getElementById("headline").textContent = `${year} Playoffs`;
  const ms = [...data.matchups].sort((a, b) => ORDER.indexOf(a.type_code) - ORDER.indexOf(b.type_code) || a.game_ids[0] - b.game_ids[0]);

  if (view === "bracket") {
    out.innerHTML = `<div class="brackets">${brackets(ms)}</div>`;
    status("done");
    return;
  }
  const asked = Number(param("game"));
  const sel = ms.find((m) => m.game_ids.includes(asked)) || ms[0];
  out.innerHTML = `<div class="scores">${ms.map((m) => scorebug(m, m === sel)).join("")}</div><div id="boxscore" class="boxscore"></div>`;
  const show = (m) => {
    for (const b of out.querySelectorAll("[data-game]")) {
      const on = Number(b.dataset.game) === m.game_ids[0];
      b.setAttribute("aria-pressed", String(on));
      b.closest(".scorebug").classList.toggle("active", on);
    }
    document.getElementById("boxscore").innerHTML = boxscore(m);
  };
  for (const b of out.querySelectorAll("[data-game]")) {
    b.addEventListener("click", () => {
      const m = ms.find((x) => x.game_ids[0] === Number(b.dataset.game));
      setParams({ year, game: m.game_ids[0] });
      show(m);
      document.getElementById("boxscore").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }
  show(sel);
  status("done");
}

async function main() {
  chrome();
  let year;
  try {
    const idx = await index();
    year = await seasonSelector("year", render, { reset: ["game"], years: idx.playoff_seasons });
  } catch (err) {
    status("error", `Couldn't load the season list (${err.message}).`);
    return;
  }
  for (const b of document.querySelectorAll("[data-view]")) {
    b.addEventListener("click", () => {
      setParams({ view: b.dataset.view === "boxscore" ? null : b.dataset.view });
      render(Number(document.getElementById("year").value));
    });
  }
  render(year);
}

main();
