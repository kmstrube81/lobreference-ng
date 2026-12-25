// Transactions page (port of the legacy Draft Log, data/raw/legacy/codepen/draft-log/src/script.js).
//
// Kept from the legacy page:
// - Season selector, newest season by default (script.js:398 go). Seasons are the ones with ledger rows (2013+).
// - A draft table per team: "<team> - Starting Cash $X" (the budget after January 1, script.js:290 getTeamCash), then
//   each Keeper, Rookie and Auction row with position, player, cost and the regular-season points he scored for that
//   team that season, and a totals row splitting keepers (+ rookies) from the auction (script.js:84-216).
// - The trade log: every row between two franchises, with players, picks and cash on each side (script.js:218-280).
// Changed / new:
// - The draft table is grouped (Transfer Portal, Keepers, Rookies, Auction) instead of bold/italic rows, and adds
//   headshots, player links, and the budget left after the draft.
// - New for 2025+: the transfer portal (who won each player, from whom, the bid and the rookie pick sent) and the rookie
//   draft in order, with the pick used when the ledger records it (2026+).
// - Trades are cards (one per trade, each side's players/picks/cash), readable on a phone; trades that complete a
//   transfer-portal win are labelled.
// - New Budgets view: each team's January 1 budget, what it spent in the draft (portal, keepers, rookies, auction),
//   trades and bank rows, and the budget at the end of the season (the same formula as the team page's Budget).
// - A team filter; year, team and view live in the query string (?year=2025&team=BB&view=trades).
// - Rows with no player on a Keeper/Auction line are workbook budget adjustments (docs/reconciliation/budgets.md).

import { franchises, index, load } from "./data.js";
import { chrome, esc, param, seasonSelector, setParams, status } from "./common.js";
import { headshot, headshots } from "./lineup.js";

const VIEWS = ["draft", "trades", "budgets"];
const DRAFT = ["Portal", "Keeper", "Rookie", "Auction"];
const GROUP = { Portal: "Transfer Portal", Keeper: "Keepers", Rookie: "Rookies", Auction: "Auction" };
const LEDGER = new Set([...DRAFT, "Bank"]);

let ctx = {}; // {teams, shots, people, year, data, names, team, view}

const money = (n) => (n < 0 ? `−$${-n}` : `$${n}`);
const signed = (n) => (n > 0 ? `+$${n}` : n < 0 ? `−$${-n}` : "—");
const cost = (t) => (t.party_a_cash || 0) - (t.party_b_cash || 0); // what party_a paid
const isTrade = (t) => !LEDGER.has(t.party_a) && !LEDGER.has(t.party_b);
const involves = (t, code) => !code || t.party_a === code || t.party_b === code;

function teamName(code, withLogo = true, cls = "logo") {
  const f = ctx.teams[code];
  const logo = withLogo && f?.logo ? `<img class="${cls}" src="${esc(f.logo)}" alt="">` : "";
  return `<a class="player-link team-link" href="team.html?team=${encodeURIComponent(code)}">${logo}<span>${esc(ctx.names[code] || f?.name || code)}</span></a>`;
}

function playerCell(pid) {
  const p = ctx.people[pid];
  if (!p) return `<span>${esc(pid)}</span>`;
  return `<span class="who">${headshot(ctx.shots, pid)}<a class="player-link" href="player.html?player=${encodeURIComponent(pid)}">${esc(p.name)}</a></span>`;
}

const pickLabel = (pick) => {
  const [season, code] = pick.split(" ");
  return `${esc(season)} rookie pick (${esc(code)})`;
};

// ------------------------------------------------------------------ draft view
function draftRows(code) {
  return ctx.data.transactions.filter((t) => t.party_a === code && DRAFT.includes(t.party_b));
}

function draftBoard(code) {
  const rows = draftRows(code);
  const budget = ctx.data.budgets[code] || { start: 0 };
  const pts = ctx.data.points[code] || {};
  let spent = 0;
  let body = "";
  const totals = { keep: [0, 0], draft: [0, 0] };
  for (const kind of DRAFT) {
    const group = rows.filter((t) => t.party_b === kind);
    if (!group.length) continue;
    const sum = group.reduce((s, t) => s + cost(t), 0);
    spent += sum;
    body += `<tr class="group"><td colspan="3">${GROUP[kind]}</td><td>${money(sum)}</td><td></td></tr>`;
    for (const t of group) {
      const pid = t.party_b_players[0];
      const p = pid ? ctx.people[pid] : null;
      const got = pid ? pts[pid] || 0 : null;
      const bucket = kind === "Auction" ? totals.draft : totals.keep;
      bucket[0] += cost(t);
      bucket[1] += got || 0;
      const used = t.party_a_picks.length ? `<span class="pick-used">${t.party_a_picks.map(pickLabel).join(", ")}</span>` : "";
      body += pid
        ? `<tr><td class="pos">${esc(p?.position || "")}</td><td class="name" colspan="2">${playerCell(pid)}${used}</td><td>${money(cost(t))}</td><td>${got}</td></tr>`
        : `<tr class="adjust"><td></td><td class="name" colspan="2">Budget adjustment <span class="short">workbook</span></td><td>${money(cost(t))}</td><td></td></tr>`;
    }
  }
  if (!rows.length) body = '<tr><td colspan="5">No draft rows.</td></tr>';
  const head = `<tr class="hed1"><th colspan="5"><span class="board-team">${teamName(code, true)}</span></th></tr>
    <tr class="hed2"><th class="pos">Pos</th><th class="name" colspan="2">Player</th><th>Cost</th><th>Pts</th></tr>`;
  const foot = `<tr class="total"><td></td><td class="name" colspan="2">Keepers / Auction</td>
      <td>${money(totals.keep[0])} / ${money(totals.draft[0])}</td><td>${totals.keep[1]} / ${totals.draft[1]}</td></tr>
    <tr class="budget-line"><td colspan="5">Starting cash ${money(budget.start)} · spent ${money(spent)} · left ${money(budget.start - spent)}</td></tr>`;
  return `<table class="stat-table draft-board"><thead>${head}</thead><tbody>${body}${foot}</tbody></table>`;
}

function portalTable() {
  const rows = ctx.data.transactions.filter((t) => t.party_b === "Portal" && involves(t, ctx.team));
  const trades = ctx.data.transactions.filter((t) => isTrade(t) && t.week === 0);
  const out = rows.map((t) => {
    const pid = t.party_b_players[0];
    const deal = trades.find((d) => d.party_a === t.party_a && d.party_b_players.includes(pid));
    const result = deal
      ? `From ${teamName(deal.party_b, false)}${deal.party_a_picks.length ? `<span class="pick-used">for the ${deal.party_a_picks.map(pickLabel).join(", ")}</span>` : ""}`
      : "Kept";
    return `<tr><td class="name">${playerCell(pid)}</td><td class="name">${teamName(t.party_a)}</td><td>${money(cost(t))}</td><td class="name">${result}</td></tr>`;
  });
  if (!out.length) return "";
  return `<table class="stat-table portal"><thead><tr class="hed1"><th colspan="4">Transfer Portal</th></tr>
    <tr class="hed2"><th class="name">Player</th><th class="name">Team</th><th>Bid</th><th class="name">Result</th></tr></thead>
    <tbody>${out.join("")}</tbody></table>`;
}

function rookieTable() {
  const rows = ctx.data.transactions.filter((t) => t.party_b === "Rookie" && t.party_b_players.length);
  const shown = rows.map((t, i) => [i + 1, t]).filter(([, t]) => involves(t, ctx.team));
  if (!shown.length) return "";
  const picks = rows.some((t) => t.party_a_picks.length);
  const body = shown
    .map(([n, t]) => {
      const pid = t.party_b_players[0];
      return `<tr><td class="rank">${n}</td><td class="name">${teamName(t.party_a)}</td><td class="name">${playerCell(pid)}</td>
        <td class="pos">${esc(ctx.people[pid]?.position || "")}</td>${picks ? `<td>${t.party_a_picks.map((k) => esc(k.split(" ")[1])).join(", ")}</td>` : ""}</tr>`;
    })
    .join("");
  return `<table class="stat-table rookies"><thead><tr class="hed1"><th colspan="${picks ? 5 : 4}">Rookie Draft</th></tr>
    <tr class="hed2"><th class="rank">#</th><th class="name">Team</th><th class="name">Player</th><th class="pos">Pos</th>${picks ? '<th title="original team of the pick">Pick</th>' : ""}</tr></thead>
    <tbody>${body}</tbody></table>`;
}

function draftView() {
  const codes = ctx.team ? [ctx.team] : ctx.data.teams.map((t) => t.franchise_id);
  const side = [portalTable(), rookieTable()].filter(Boolean);
  return `${side.length ? `<div class="tables two">${side.join("")}</div>` : ""}
    <div class="boards">${codes.map(draftBoard).join("")}</div>`;
}

// ------------------------------------------------------------------ trades view
function sends(t, side) {
  const items = [
    ...t[`party_${side}_players`].map((pid) => `<li>${playerCell(pid)}<span class="pos">${esc(ctx.people[pid]?.position || "")}</span></li>`),
    ...t[`party_${side}_picks`].map((p) => `<li class="pick">${pickLabel(p)}</li>`),
    ...(t[`party_${side}_cash`] ? [`<li class="cash">${money(t[`party_${side}_cash`])}</li>`] : []),
  ];
  return `<div class="trade-side"><h3>${teamName(t[`party_${side}`], true, "logo")}<span class="gives">sends</span></h3>
    <ul>${items.join("") || '<li class="note">nothing</li>'}</ul></div>`;
}

function tradesView() {
  const portal = new Set(ctx.data.transactions.filter((t) => t.party_b === "Portal").flatMap((t) => t.party_b_players));
  const rows = ctx.data.transactions.filter((t) => isTrade(t) && involves(t, ctx.team));
  if (!rows.length) return `<p class="note">No trades${ctx.team ? " for this team" : ""} in ${ctx.year}.</p>`;
  return `<div class="trades">${rows
    .map((t) => {
      const tag = t.week === 0 && t.party_b_players.some((p) => portal.has(p)) ? " · transfer portal" : "";
      const when = t.week === 0 ? "Offseason / draft" : `Week ${t.week}`;
      return `<article class="trade"><div class="trade-when">${when}${tag}</div><div class="trade-sides">${sends(t, "a")}${sends(t, "b")}</div></article>`;
    })
    .join("")}</div>`;
}

// ------------------------------------------------------------------ budgets view
function budgetsView() {
  const cols = [["start", "Start"], ["Portal", "Portal"], ["Keeper", "Keepers"], ["Rookie", "Rookies"], ["Auction", "Auction"],
    ["trades", "Trades"], ["Bank", "Bank"], ["end", ctx.year === ctx.current ? "Now" : "End"]]; // prettier-ignore
  const codes = ctx.team ? [ctx.team] : ctx.data.teams.map((t) => t.franchise_id);
  const used = new Set(["start", "end", "trades"]);
  const rows = codes.map((code) => {
    const b = ctx.data.budgets[code] || { start: 0, end: 0 };
    const v = { start: b.start, end: b.end, trades: 0, Portal: 0, Keeper: 0, Rookie: 0, Auction: 0, Bank: 0 };
    for (const t of ctx.data.transactions) {
      if (t.week < 0 || !involves(t, code)) continue;
      const mine = t.party_a === code ? -cost(t) : cost(t); // cash this team received (net)
      const other = t.party_a === code ? t.party_b : t.party_a;
      const key = LEDGER.has(other) ? other : "trades";
      v[key] += mine;
      if (mine) used.add(key);
    }
    return [code, v];
  });
  const shown = cols.filter(([k]) => used.has(k));
  const cell = (k, n) => (k === "start" || k === "end" ? money(n) : signed(n));
  // On phones the ledger columns (portal, keepers, rookies, auction, trades, bank) fold into one "Change" column
  // between Start and the end balance (CSS swaps .detail for .net).
  const detail = (k) => k !== "start" && k !== "end";
  const net = (v) => shown.filter(([k]) => detail(k)).reduce((n, [k]) => n + v[k], 0);
  const cells = (v) =>
    shown
      .map(([k]) => {
        const td = `<td class="${[k === "end" ? "strong" : "", detail(k) ? "detail" : ""].join(" ").trim()}">${cell(k, v[k])}</td>`;
        return k === "end" ? `<td class="net">${signed(net(v))}</td>${td}` : td;
      })
      .join("");
  const body = rows.map(([code, v]) => `<tr><td class="name">${teamName(code)}</td>${cells(v)}</tr>`).join("");
  const heads = shown
    .map(([k, l]) => (k === "end" ? `<th class="net">Change</th><th>${l}</th>` : `<th${detail(k) ? ' class="detail"' : ""}>${l}</th>`))
    .join("");
  const bankNote = used.has("Bank")
    ? '<p class="note">Bank: before 2021 the budget rolled over on draft day: leftover cash went back to the bank and the next season\'s budget was deposited (decisions §3).</p>'
    : "";
  return `<div class="table-wrap"><table class="stat-table budgets"><thead><tr class="hed1"><th colspan="${shown.length + 2}">${ctx.year} Budgets</th></tr>
    <tr class="hed2"><th class="name">Team</th>${heads}</tr></thead><tbody>${body}</tbody></table></div>${bankNote}`;
}

// ------------------------------------------------------------------ page
function draw() {
  for (const b of document.querySelectorAll("[data-view]")) b.setAttribute("aria-pressed", String(b.dataset.view === ctx.view));
  const view = { draft: draftView, trades: tradesView, budgets: budgetsView }[ctx.view];
  document.getElementById("view").innerHTML = view();
}

async function render(year) {
  ctx.year = year;
  status("loading", `Loading ${year}…`);
  document.getElementById("view").innerHTML = "";
  try {
    ctx.data = await load(`transactions/${year}.json`);
  } catch (err) {
    status("error", `Couldn't load ${year} transactions (${err.message}).`);
    return;
  }
  ctx.names = Object.fromEntries(ctx.data.teams.map((t) => [t.franchise_id, t.team_name]));
  const sel = document.getElementById("team");
  sel.innerHTML = `<option value="">All teams</option>${ctx.data.teams.map((t) => `<option value="${esc(t.franchise_id)}">${esc(t.team_name)}</option>`).join("")}`;
  ctx.team = ctx.names[param("team")] ? param("team") : "";
  sel.value = ctx.team;
  document.getElementById("headline").textContent = `${year} Transactions`;
  document.title = `${year} Transactions · League of Brothers`;
  document.getElementById("note").textContent = "Draft (transfer portal, keepers, rookies, auction), trades and budgets for the season.";
  draw();
  status("done");
}

async function main() {
  chrome();
  let idx, list;
  try {
    [idx, ctx.teams, ctx.shots, list] = await Promise.all([index(), franchises(), headshots(), load("players/index.json")]);
  } catch (err) {
    status("error", `Couldn't load the site index (${err.message}).`);
    return;
  }
  ctx.current = idx.current_season;
  ctx.people = Object.fromEntries(list.map((p) => [p.player_id, p]));
  ctx.view = VIEWS.includes(param("view")) ? param("view") : "draft";
  for (const b of document.querySelectorAll("[data-view]")) {
    b.addEventListener("click", () => {
      ctx.view = b.dataset.view;
      setParams({ view: ctx.view === "draft" ? null : ctx.view }, true);
      draw();
    });
  }
  document.getElementById("team").addEventListener("change", (e) => {
    ctx.team = e.target.value;
    setParams({ team: ctx.team || null }, true);
    draw();
  });
  const year = await seasonSelector("year", (y) => {
    ctx.view = VIEWS.includes(param("view")) ? param("view") : "draft";
    render(y);
  }, { years: idx.transaction_seasons }); // prettier-ignore
  render(year);
}

main();
