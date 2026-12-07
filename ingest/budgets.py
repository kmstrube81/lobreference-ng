"""Budget ledger for 2025+ and the budget reconciliation against the workbook (docs/reconciliation/budgets.md).

The Drive ledger (DATA_Transactions) stops after 2024. From 2025 the `transactions` rows come from (decisions §3
"Budgets"):

  week -1  Jan 1 deposit   Bank -> team. The workbook's "Budget Amounts" panel records each team's Jan 1 budget; the
                           deposit is that budget minus the balance carried from last season. The rule is $600, capped
                           so the budget is at most $750; any other amount is listed in the report (like the Drive
                           ledger's $601–$603 deposits, decisions §3).
  week 0   Transfer portal  workbook "RFA Results" (2025: PORTAL_KASEY): the winner pays the bid to `Portal`
                           and gets the player, and his rookie pick goes to the owner; or the owner keeps the
                           player at the bid ("<team> keeper for $N").
           Rookie draft     workbook "<year> Rookie Draft Results" (2026+), else the ESPN keepers with no
                           previous-season NFL stats (2025 has no results panel). $0: the workbook budgets don't
                           charge rookies.
           Keepers          every other ESPN keeper, at the workbook's listed cost ("Puka Nacua ($118)") when
                           there is a list, else the formula: ceil(previous-season ESPN total / 2), at least $20.
                           ESPN's season total is the sum of each game's points (checked for 55 players in 2024).
                           ESPN's own keeper prices are adjusted to balance budgets (one lump per team), so they're
                           never used.
           Auction          ESPN draft price of every non-keeper pick.
           Adjustment       if a team's ledger balance after keepers or after the auction differs from the workbook's,
                           one `Keeper`/`Auction` row with no players makes up the difference; each is listed in the
                           report for Kasey.
  week N   Trades           the workbook's "Trades" sentences ("Week 7: CC trades Chase McLaughlin and $10 to LM for
                           Ka'imi Fairbairn"); a "<year> rookie pick" is the trading team's own pick.

Every season's balances (2021+) are then checked against every workbook checkpoint (Jan 1, after RFA, after keepers,
after the auction, end of week N, next Jan 1).

Issue forms (Phase 5c, ingest/forms.py) fill in what the workbook doesn't have: keeper costs and rookie picks for a
team when the season has no workbook keeper list / rookie results (the order of trust for who is a keeper or rookie
pick is workbook -> forms -> ESPN's keeper flag, Kasey 2026-12-06: a player marked by the list or form is one even
when ESPN drafted him at auction; every other ESPN pick is what ESPN says); trades the workbook doesn't list (one
it does, with the same week, teams and items, is counted once); and cash payments to or from the Bank. A season with no
workbook sheet at all gets the Jan 1 deposit by the rule, no adjustment rows and no checkpoints.
"""

from __future__ import annotations

import datetime as dt
import json
import math
import re
from collections import defaultdict
from pathlib import Path

from ingest import espn
from ingest.common import RAW, ROOT, norm
from ingest.forms import Submissions
from ingest.workbook_awards import TEAM_ALIASES, Panels

FIRST = 2025  # first season not in the Drive ledger
RECON = ROOT / "docs" / "reconciliation" / "budgets.md"
DEPOSIT, CAP = 600, 750
KEEPER_MIN = 20  # Kasey, 2026-12-04: the minimum keeper cost
# Transfer portal results with no workbook panel (Kasey, 2026-12-04). BB's highest rookie pick in 2025 was #4, RM's
# (the 2024 tab's "2025 Rookie Draft Order": "4. USA Brother Beaters (via RM)"); BR made three rookie picks with two
# of its own.
PORTAL_KASEY = {
    2025: [
        {"bidder": "BB", "name": "Marvin Harrison Jr.", "owner": "BR", "bid": 21, "pick": "2025 RM",
         "result": "BB for $21, BR 4th rookie draft pick"},
        {"bidder": None, "name": "Malik Nabers", "owner": "BB", "bid": 28, "result": "BB keeper for $28"},
    ],
}  # fmt: skip
CODE_RE = r"Aaron's 499|Arms|Arm|499|BB|BR|CC|LM|NH|RM"
TRADE_RE = re.compile(rf"^Week (\d+): ({CODE_RE}) trades? (.+) to (?:the )?({CODE_RE}) for (.+?)\.?$")
CASH_RE = re.compile(r"^\$(\d+)$")
PICK_RE = re.compile(r"^(\d{4}) rookie (?:draft )?pick$")
KEEPER_RE = re.compile(r"(?:^|,)\s*([^()]+?)\s*\((?:\$(\d+)|RFA Keeper)\)")
PORTAL_WON_RE = re.compile(r"^(\S+) for \$(\d+)[,;] (\S+) (\d+)(?:st|nd|rd|th) rookie draft pick$")
PORTAL_KEPT_RE = re.compile(r"^(\S+) keeper for \$(\d+)$")
SHORT_NAMES = {"Dirt Burrow Arms": "Dirt Burrow Armadillos"}  # the workbook's budget panels shorten it
VIA_RE = re.compile(r"^(.+?)\s*\(via (\S+)\)$")


class BudgetError(RuntimeError):
    pass


def _code(text) -> str:
    t = str(text).strip()
    t = "499" if t == "Aaron's 499" else t
    return TEAM_ALIASES.get(t, t)


def cash_delta(t: dict, team: str) -> int:
    """The legacy budget formula (teamprofile script.js:143): + cash received, - cash paid."""
    d = 0
    for me, other in (("a", "b"), ("b", "a")):
        if t[f"party_{me}"] == team:
            d += (t[f"party_{other}_cash"] or 0) - (t[f"party_{me}_cash"] or 0)
    return d


class Ledger:
    def __init__(self, tables: dict[str, list[dict]], note, team_name, espn_dir: Path = RAW / "espn", wb=None,
                 forms: Submissions | None = None) -> None:  # fmt: skip
        self.tables, self.note, self.team_name, self.espn_dir = tables, note, team_name, espn_dir
        self.panels = Panels(tables["players"], tables["owners"], tables["owner_tenure"], wb=wb)
        self.forms = forms or Submissions(self.panels)
        self.by_espn = {p["espn_id"]: p["player_id"] for p in tables["players"] if p["espn_id"] is not None}
        self.codes = sorted({f["franchise_id"] for f in tables["franchises"]})
        self.rows: list[dict] = tables["transactions"]
        self.next_id = max(t["transaction_id"] for t in self.rows) + 1
        self.findings: dict[int, list[str]] = defaultdict(list)  # season -> report lines
        self.checks: dict[int, list[tuple]] = {}  # season -> [(label, team, ledger, workbook)]

    # ------------------------------------------------------------ helpers
    def _grid_find(self, season: int, pred) -> list[tuple[int, int]]:
        g = self.panels.grid(season)
        return [(r, c) for r, row in enumerate(g) for c, v in enumerate(row) if v is not None and pred(v)]

    def _text(self, season: int, r: int, c: int) -> str:
        v = self.panels.cell(season, r, c)
        return "" if v is None else str(v).strip()

    def _franchise(self, season: int, name: str, where: str) -> str:
        if _code(name) in self.codes:
            return _code(name)
        name = SHORT_NAMES.get(name, name)
        hits = [c for c in self.codes if norm(self.team_name(c, season)) == norm(name)]
        if len(hits) != 1:
            raise BudgetError(f"{where}: team {name!r} matches {hits}")
        return hits[0]

    def _add(self, season: int, week: int, a: str, b: str, **kw) -> dict:
        row = {"transaction_id": self.next_id, "season": season, "week": week, "party_a": a, "party_b": b}
        for p in ("a", "b"):
            row[f"party_{p}_players"] = kw.get(f"{p}_players") or None
            row[f"party_{p}_cash"] = kw.get(f"{p}_cash")
            row[f"party_{p}_picks"] = kw.get(f"{p}_picks") or None
        self.rows.append(row)
        self.next_id += 1
        return row

    def balance(self, team: str, upto: tuple[int, int], rows: list[dict] | None = None) -> int:
        return sum(cash_delta(t, team) for t in (rows or self.rows) if (t["season"], t["week"]) <= upto)

    def _balances(self, upto: tuple[int, int]) -> dict[str, int]:
        return {c: self.balance(c, upto) for c in self.codes}

    # ------------------------------------------------------------ workbook panels
    def right_panel(self, season: int) -> dict[str, dict[str, int]]:
        """{team: {jan1|rfa|keepers|auction: balance}} from the "Budget" table beside the awards."""
        for r, c in self._grid_find(season, lambda v: str(v).strip() == "Team"):
            first = self._text(season, r + 1, c)
            if not first or _code(first) not in self.codes:
                continue
            cols = {}
            for i in range(1, 8):
                v = self.panels.cell(season, r - 1, c + i)
                label = " ".join(self._text(season, rr, c + i) for rr in (r - 2, r - 1, r))
                if isinstance(v, dt.datetime) and v.year == season:
                    cols["jan1"] = c + i
                elif "After" in label and "RFA" in label:
                    cols["rfa"] = c + i
                elif "After" in label and "Keepers" in label:
                    cols["keepers"] = c + i
                elif "After" in label and "Auction" in label:
                    cols["auction"] = c + i
            if not {"jan1", "keepers", "auction"} <= cols.keys():
                continue  # another table with a "Team" column
            out = {}
            for rr in range(r + 1, r + 1 + len(self.codes)):
                out[_code(self._text(season, rr, c))] = {
                    k: int(self.panels.cell(season, rr, cc)) for k, cc in cols.items()
                }
            return out
        raise BudgetError(f"{season}: no budget panel")

    def left_panel(self, season: int) -> list[tuple[str, dict[str, int]]]:
        """[(label, {team: balance})] from "Budget Amounts": AD, end of week N (several columns can share a week:
        one per trade; the last one is the week's end), next Jan 1."""
        hits = self._grid_find(season, lambda v: str(v).strip() == "End of Week")
        if not hits:
            raise BudgetError(f"{season}: no Budget Amounts panel")
        r, c = hits[0]
        cols: list[tuple[str, int]] = []
        for i in range(c + 1, c + 16):
            label = self._text(season, r, i)
            if not label:
                continue
            if "Jan 1" in label or "Starting Budget" in label:
                cols.append(("next_jan1", i))
            elif label == "AD":
                cols.append(("AD", i))
            elif m := re.fullmatch(r"wk?(\d+)", label):
                cols.append((f"w{int(m.group(1))}", i))
        for i in range(c + 1, c + 16):  # 2021: "Starting Budget for 2022" sits on the next row
            if "Starting Budget" in self._text(season, r + 1, i):
                cols.append(("next_jan1", i))
        rows = {}
        for rr in range(r + 2, r + 2 + len(self.codes)):
            rows[self._franchise(season, self._text(season, rr, c), f"{season}!budget row {rr + 1}")] = rr
        out: dict[str, dict[str, int]] = {}
        for label, i in cols:
            vals = {t: self.panels.cell(season, rr, i) for t, rr in rows.items()}
            if all(isinstance(v, (int, float)) for v in vals.values()):
                out[label] = {t: int(v) for t, v in vals.items()}  # a later column for the same week wins
        return list(out.items())

    def trades(self, season: int) -> list[str]:
        hits = self._grid_find(season, lambda v: str(v).startswith("Trades - completed"))
        if not hits:
            return []
        r, c = hits[0]
        lines: list[str] = []
        for rr in range(r + 1, r + 40):
            text = self._text(season, rr, c)
            if not text or text.startswith("Ex.") or "Rookie Draft Order" in text:
                if "Rookie Draft Order" in text:
                    break
                continue
            if text.startswith("Week"):
                lines.append(text)
            elif lines:
                lines[-1] = f"{lines[-1]} {text}"
        return [re.sub(r"\s+", " ", x).strip() for x in lines]

    def portal(self, season: int) -> list[dict]:
        hits = self._grid_find(season, lambda v: str(v).strip() == "RFA Results:")
        out = []
        for r, c in hits[:1]:
            for rr in range(r, r + 12):
                bidder, player, bid, result = (self._text(season, rr, c + k) for k in (1, 2, 5, 6))
                if not bidder:
                    break
                m = re.fullmatch(r"(.+?)\s*\((\S+)\)", player)
                if not m:
                    raise BudgetError(f"{season}!RFA row {rr + 1}: can't read {player!r}")
                out.append({"bidder": _code(bidder), "name": m.group(1), "owner": _code(m.group(2)), "bid": int(bid),
                            "result": result, "where": f"{season}!RFA row {rr + 1}"})  # fmt: skip
        if not hits:
            out = [{**p, "where": f"{season} portal (Kasey, 2026-12-04)"} for p in PORTAL_KASEY.get(season, [])]
        return out

    def rookie_results(self, season: int) -> list[dict]:
        hits = self._grid_find(season, lambda v: str(v).strip() == f"{season} Rookie Draft Results")
        out = []
        for r, c in hits[:1]:
            name_col = next(i for i in range(c, c + 10) if self._text(season, r + 1, i) == "Drafted Player")
            for rr in range(r + 2, r + 12):
                n, team = self.panels.cell(season, rr, c - 1), self._text(season, rr, c)
                if not isinstance(n, (int, float)) or not team:
                    break
                m = VIA_RE.match(team)
                holder = self._franchise(season, m.group(1) if m else team, f"{season}!rookie row {rr + 1}")
                via = _code(m.group(2)) if m else holder
                name = self._text(season, rr, name_col).split(",")[0]
                out.append(
                    {"pick": int(n), "team": holder, "via": via, "name": name, "where": f"{season}!rookie row {rr + 1}"}
                )
        return out

    def keeper_list(self, season: int) -> dict[str, list[tuple[str, int | None]]]:
        """{team: [(player name, cost or None for an RFA keeper)]} from "<year> Keepers (Alphabetical...)"."""
        out: dict[str, list] = {}
        for r, c in self._grid_find(season, lambda v: str(v).startswith(f"{season} Keepers")):
            for rr in range(r + 3, r + 3 + len(self.codes)):
                team, text = self._text(season, rr, c), self._text(season, rr, c + 1)
                if not team or _code(team) not in self.codes:
                    break
                out[_code(team)] = [
                    (m.group(1), int(m.group(2)) if m.group(2) else None) for m in KEEPER_RE.finditer(text)
                ]
        return out

    # ------------------------------------------------------------ ESPN
    def draft(self, season: int) -> tuple[list[dict], dict[int, float]]:
        d = self.espn_dir / str(season)
        picks = espn.parse_draft(json.loads((d / "draft.json").read_text(encoding="utf-8")))
        tot_path = d / f"player-totals-{season - 1}.json"
        totals = espn.parse_season_totals(json.loads(tot_path.read_text(encoding="utf-8")), season - 1)
        for p in picks:
            p["player_id"] = self.by_espn.get(p["espn_id"])
            if p["player_id"] is None:  # never named in a saved file (cut before week 1); the row keeps the cash
                if p["keeper"]:
                    raise BudgetError(f"{season} draft: keeper {p['espn_id']} isn't in players.csv")
                self.findings[season].append(
                    f"Auction: {p['franchise_id']} paid ${p['price']} for ESPN player {p['espn_id']}, who isn't named "
                    "in any saved ESPN file (cut before week 1); the row has no player."
                )
        return picks, totals

    # ------------------------------------------------------------ build
    def seasons(self) -> list[int]:
        return sorted(int(p.parent.name) for p in self.espn_dir.glob("*/draft.json") if int(p.parent.name) >= FIRST)

    def run(self) -> None:
        for season in self.seasons():
            self.build_season(season)
        for season in range(2021, max(self.seasons(), default=2024) + 1):
            self.check(season)

    def build_season(self, season: int) -> None:
        log = self.findings[season]
        try:
            right = self.right_panel(season)
        except BudgetError:
            if self.panels.grid(season):
                raise
            right = None  # no workbook sheet: the rules and the forms only
            log.append("No workbook sheet: Jan 1 deposits by the rule; no checkpoints to match.")
        carried = self._balances((season - 1, 99))
        # Jan 1 deposits
        for team in self.codes:
            rule = max(0, min(DEPOSIT, CAP - carried[team]))
            amount = right[team]["jan1"] - carried[team] if right else rule
            if amount != rule:
                log.append(
                    f"Jan 1: {team} carried ${carried[team]}; the workbook's Jan 1 budget is "
                    f"${right[team]['jan1']}, a ${amount} deposit (rule: ${rule}). Kept as the workbook has it."
                )
            self._add(season, -1, team, "Bank", b_cash=amount)
        # Transfer portal
        portal_players: set[str] = set()
        rookies = self.rookie_results(season)
        for p in self.portal(season):
            pid = self.panels.player(p["name"], p["where"])
            portal_players.add(pid)
            if m := PORTAL_WON_RE.match(p["result"]):
                winner, price, owner, nth = _code(m.group(1)), int(m.group(2)), _code(m.group(3)), int(m.group(4))
                if (winner, price, owner) != (p["bidder"], p["bid"], p["owner"]):
                    raise BudgetError(f"{p['where']}: result {p['result']!r} doesn't match the bid row")
                pick = next((r for r in rookies if r["pick"] == nth), None)
                if pick and (pick["team"], pick["via"]) != (owner, winner):
                    raise BudgetError(f"{p['where']}: rookie pick {nth} is {pick}, expected {owner} via {winner}")
                self._add(season, 0, winner, "Portal", a_cash=price, b_players=[pid])
                self._add(season, 0, winner, owner, a_picks=[p.get("pick") or f"{season} {winner}"], b_players=[pid])
            elif m := PORTAL_KEPT_RE.match(p["result"]):
                if _code(m.group(1)) != p["owner"]:
                    raise BudgetError(f"{p['where']}: {p['result']!r}: the keeper isn't the owner {p['owner']}")
                self._add(season, 0, p["owner"], "Portal", a_cash=int(m.group(2)), b_players=[pid])
            else:
                raise BudgetError(f"{p['where']}: can't read the result {p['result']!r}")
        if right and "rfa" in next(iter(right.values())):
            self._expect(season, (season, 0), "rfa", right, "Portal", log)
        # Rookie draft, keepers, auction
        picks, totals = self.draft(season)
        keepers = [p for p in picks if p["keeper"] and p["player_id"] not in portal_players]
        team_forms = {f.keepers()["team"]: f for f in self.forms.of("keepers", season)}
        if len(team_forms) < len(self.forms.of("keepers", season)):
            raise BudgetError(
                f"{season}: two keeper forms for one team: {[f.issue for f in self.forms.of('keepers', season)]}"
            )
        if rookies:
            rookie_ids = set()
            for r in rookies:
                pid = self.panels.player(r["name"], r["where"])
                rookie_ids.add(pid)
                self._add(season, 0, r["team"], "Rookie", a_cash=0, a_picks=[f"{season} {r['via']}"], b_players=[pid])
        else:
            rookie_ids = set()
            for team, form in team_forms.items():  # the keepers forms' rookie picks
                for pid, via in form.keepers()["rookies"]:
                    rookie_ids.add(pid)
                    self._add(season, 0, team, "Rookie", a_cash=0, a_picks=[f"{season} {via}"], b_players=[pid])
            fallback = {p["player_id"] for p in keepers if p["espn_id"] not in totals and p["franchise_id"] not in
                        {t for t, f in team_forms.items() if f.keepers()["rookies"]}}  # fmt: skip
            for p in keepers:
                if p["player_id"] in fallback:
                    self._add(season, 0, p["franchise_id"], "Rookie", a_cash=0, b_players=[p["player_id"]])
            rookie_ids |= fallback
            if fallback:
                log.append(f"Rookie draft: no results panel or form, so the rookies are the ESPN keepers with no "
                           f"{season - 1} NFL stats ({len(fallback)}).")  # fmt: skip
        listed = self.keeper_list(season)
        for form in team_forms.values():
            self.forms.mark(form, {
                (False, False): "keepers and rookie picks used",
                (True, False): "rookie picks used; not its keepers (the workbook has the keeper list)",
                (False, True): "keepers used; not its rookie picks (the workbook has the rookie draft results)",
                (True, True): "not used: the workbook has the keeper list and the rookie draft results",
            }[(bool(listed), bool(rookies))])  # fmt: skip
        # Who is a keeper: the workbook's keeper list, else the team's Keepers form, else ESPN's keeper flag (Kasey,
        # 2026-12-06: workbook -> forms -> ESPN). A player the list or form marks as a keeper is one even when ESPN
        # drafted him at auction; everyone else ESPN drafted at auction is an auction pick at ESPN's price.
        by_pid = {p["player_id"]: p for p in picks if p["player_id"]}
        marked: set[str] = set(rookie_ids)
        for team in self.codes:
            form = None if listed else team_forms.get(team)
            if form:
                costs, source, kept = dict(form.keepers()["keepers"]), f"keepers form #{form.issue}", "Form"
            else:
                costs = {self.panels.player(n, f"{season} keepers {team}"): c for n, c in listed.get(team, [])}
                source, kept = "the workbook", "Workbook"
            for p in keepers:
                if p["franchise_id"] != team or p["player_id"] in rookie_ids:
                    continue
                pid = p["player_id"]
                if p["espn_id"] not in totals:
                    raise BudgetError(f"{season}: keeper {pid} ({team}) has no {season - 1} total for the keeper cost")
                formula = max(KEEPER_MIN, math.ceil(totals[p["espn_id"]] / 2))
                cost = costs.pop(pid, formula) if listed or form else formula
                if cost != formula:
                    log.append(f"Keeper cost: {team} {pid} is ${cost} in {source}; the formula gives ${formula} "
                               f"(ESPN {season - 1} total {totals[p['espn_id']]:g}). {kept} kept.")  # fmt: skip
                self._add(season, 0, team, "Keeper", a_cash=cost, b_players=[pid])
                marked.add(pid)
            for pid, cost in costs.items():  # marked as keepers here but not in ESPN: the list or form wins
                if cost is None or pid in portal_players:
                    continue  # an RFA keeper: charged by the transfer portal
                espn = by_pid.get(pid)
                how = (f"ESPN has him as {espn['franchise_id']}'s ${espn['price']} auction pick" if espn and
                       not espn["keeper"] else "he isn't in the ESPN draft")  # fmt: skip
                log.append(f"Keeper: {team} {pid} is a ${cost} keeper in {source}; {how}. {kept} kept: a keeper row "
                           "and no auction row.")  # fmt: skip
                self._add(season, 0, team, "Keeper", a_cash=cost, b_players=[pid])
                marked.add(pid)
        if right:
            self._expect(season, (season, 0), "keepers", right, "Keeper", log)
        for p in picks:
            if p["keeper"]:
                continue
            if p["player_id"] in marked:
                if p["player_id"] in rookie_ids:
                    log.append(f"Rookie draft: {p['player_id']} is a rookie pick; ESPN has him as "
                               f"{p['franchise_id']}'s ${p['price']} auction pick. No auction row.")  # fmt: skip
                continue
            self._add(
                season,
                0,
                p["franchise_id"],
                "Auction",
                a_cash=p["price"],
                b_players=[p["player_id"]] if p["player_id"] else None,
            )
        if right:
            self._expect(season, (season, 0), "auction", right, "Auction", log)
        # Trades: the workbook's, then the forms' it doesn't have; then the forms' cash payments
        for text in self.trades(season):
            self._trade(season, text)
        # week 0 too: a transfer portal result entered as a Trade form matches the workbook's pick-for-player row
        listed_trades = [_trade_key(t) for t in self.rows if t["season"] == season and t["week"] >= 0
                         and t["party_b"] in self.codes]  # fmt: skip
        for form in self.forms.of("trade", season):
            t = form.trade()
            row = self._add(season, t["week"], t["a"], t["b"], a_players=t["x"]["players"], a_cash=t["x"]["cash"],
                            a_picks=t["x"]["picks"], b_players=t["y"]["players"], b_cash=t["y"]["cash"],
                            b_picks=t["y"]["picks"])  # fmt: skip
            if _trade_key(row) in listed_trades:
                self.rows.pop()
                self.next_id -= 1
                self.forms.mark(form, "not used: the workbook lists the same trade")
            else:
                self.forms.mark(form, f"transaction {row['transaction_id']}")
        for form in self.forms.of("cash", season):
            c = form.cash()
            row = self._add(season, c["week"], c["team"], "Bank", a_cash=None if c["receives"] else c["amount"],
                            b_cash=c["amount"] if c["receives"] else None)  # fmt: skip
            self.forms.mark(form, f"transaction {row['transaction_id']}")
            log.append(f"Cash form #{form.issue}: {c['team']} {'receives' if c['receives'] else 'pays'} "
                       f"${c['amount']} (week {c['week']}): {c['reason'] or 'no reason given'}.")  # fmt: skip

    def _expect(self, season: int, upto, key: str, right, party: str, log) -> None:
        """Add one `party` row per team whose balance differs from the workbook's `key` checkpoint (called as each
        stage of the draft is added, so the balance is the one after that stage)."""
        for team in self.codes:
            have, want = self.balance(team, upto), right[team][key]
            if have != want:
                d = have - want  # > 0: the team paid less than the workbook says
                self._add(season, 0, team, party, a_cash=d if d > 0 else None, b_cash=-d if d < 0 else None)
                log.append(
                    f"After {'the auction' if key == 'auction' else key}: {team} is ${have} by the ledger, "
                    f"${want} in the workbook; a ${abs(d)} {party} adjustment row matches the workbook."
                )

    def _items(self, season: int, team: str, text: str, where: str) -> dict:
        text = re.sub(r",\s*(Jr\.|Sr\.)", r" \1", text)
        out = {"players": [], "cash": None, "picks": []}
        for item in filter(None, (x.strip() for x in re.split(r",\s*(?:and\s+)?|\s+and\s+", text))):
            if m := CASH_RE.match(item):
                out["cash"] = (out["cash"] or 0) + int(m.group(1))
            elif m := PICK_RE.match(item):
                out["picks"].append(f"{m.group(1)} {team}")
            else:
                name = re.sub(r"\s+defense$", "", item)
                out["players"].append(self.panels.player(name, where))
        return out

    def _trade(self, season: int, text: str) -> None:
        m = TRADE_RE.match(text)
        if not m:
            raise BudgetError(f"{season} trades: can't read {text!r}")
        week, a, gives, b, gets = int(m.group(1)), _code(m.group(2)), m.group(3), _code(m.group(4)), m.group(5)
        where = f"{season} trade {text!r}"
        x, y = self._items(season, a, gives, where), self._items(season, b, gets, where)
        self._add(season, week, a, b, a_players=x["players"], a_cash=x["cash"], a_picks=x["picks"],
                  b_players=y["players"], b_cash=y["cash"], b_picks=y["picks"])  # fmt: skip

    # ------------------------------------------------------------ reconciliation
    def check(self, season: int) -> None:
        if not self.panels.grid(season):
            return  # no workbook sheet, nothing to check against
        right, left = self.right_panel(season), self.left_panel(season)
        keeper_rows = [t for t in self.rows if t["season"] == season and t["week"] == 0 and "Auction" not in
                       (t["party_a"], t["party_b"]) and "Rookie" not in (t["party_a"], t["party_b"])]  # fmt: skip
        out = []
        for team in self.codes:
            pre = [t for t in self.rows if (t["season"], t["week"]) < (season, 0)]
            out.append(("Jan 1", team, self.balance(team, (season, -1)), right[team]["jan1"]))
            out.append(
                ("After keepers", team, self.balance(team, (season, 0), pre + keeper_rows), right[team]["keepers"])
            )
        for label, vals in left:
            upto = {"AD": (season, 0), "next_jan1": (season + 1, -1)}.get(label) or (season, int(label[1:]))
            for team, v in vals.items():
                have = self.balance(team, upto)
                if label == "next_jan1" and not any(t["season"] == season + 1 for t in self.rows):
                    end = self.balance(team, (season, 99))  # next season isn't in the ledger yet: apply the rule
                    have = end + max(0, min(DEPOSIT, CAP - end))
                name = {"AD": "After the auction", "next_jan1": f"{season + 1} Jan 1"}.get(
                    label, f"End of week {label[1:]}"
                )
                out.append((name, team, have, v))
        self.checks[season] = out

    def current(self) -> dict[str, int]:
        return {c: self.balance(c, (9999, 99)) for c in self.codes}

    def report(self) -> str:
        lines = [
            "# Budget reconciliation: ledger vs workbook",
            "",
            "Generated by `python -m ingest.drive` (ingest/budgets.py); don't edit. The ledger is",
            f"`data/transactions.csv`: the Drive ledger through 2024, then {FIRST}+ built from the workbook and the",
            'ESPN drafts (rules: decisions §3 "Budgets"). Balances use the legacy formula (+ cash received, − cash',
            'paid). Every workbook "Budget Amounts" checkpoint is compared; when several columns share a week (one per',
            "trade), the last one is the week's end.",
            "",
            "2021–2024 are the Drive ledger as recorded, so their differences are between the two records:",
            "",
            "- **Jan 1 / after keepers +1 to +3:** the Drive ledger's $601–$603 deposits (decisions §3). The extra",
            "  dollars pay the $1 rookie picks the Drive ledger charges and the workbook doesn't, so the two agree",
            "  again after the auction.",
            "- **A trade a week apart** (2021 weeks 4 and 6, CC week 7): the workbook dates it a week earlier than",
            "  the Drive ledger; the next week agrees.",
            "- **BB +$5, 2021 draft to the 2024 draft:** the Drive ledger's 2021 BB keepers cost $5 less than the",
            "  workbook's, and its 2024 BB keepers $5 more, which closes it.",
            "- **BR −$1, 2023 draft to the 2025 deposit:** the Drive ledger's 2023 BR keepers cost $1 more than the",
            "  workbook's; the workbook's 2025 Jan 1 budget ($634, a $601 deposit) closes it.",
            "",
            "## Current balances",
            "",
            "| Team | Ledger |",
            "|---|---:|",
        ]
        lines += [f"| {c} | {v} |" for c, v in sorted(self.current().items(), key=lambda kv: -kv[1])]
        for season in sorted(self.checks):
            diffs = [x for x in self.checks[season] if x[2] != x[3]]
            lines += ["", f"## {season}", "", f"{len(self.checks[season])} checkpoints, {len(diffs)} differ."]
            if diffs:
                lines += [
                    "",
                    "| Checkpoint | Team | Ledger | Workbook | Ledger − Workbook |",
                    "|---|---|---:|---:|---:|",
                ]
                lines += [f"| {lab} | {t} | {h} | {w} | {h - w:+d} |" for lab, t, h, w in diffs]
            if self.findings.get(season):
                lines += ["", "Built from the workbook and ESPN:", ""] + [f"- {f}" for f in self.findings[season]]
        return "\n".join(lines) + "\n"

    def write_recon(self) -> None:
        RECON.parent.mkdir(parents=True, exist_ok=True)
        RECON.write_text(self.report(), encoding="utf-8", newline="\n")


def _trade_key(t: dict) -> tuple:
    """A trade regardless of which team is A: week and each side's (team, players, cash, picks)."""
    sides = sorted(
        (t[f"party_{p}"], tuple(sorted(t[f"party_{p}_players"] or [])), t[f"party_{p}_cash"] or 0,
         tuple(sorted(t[f"party_{p}_picks"] or [])))
        for p in ("a", "b")
    )  # fmt: skip
    return (t["week"], *sides)


def build(tables: dict[str, list[dict]], note, team_name, forms: Submissions | None = None) -> Ledger:
    ledger = Ledger(tables, note, team_name, forms=forms)
    ledger.run()
    return ledger
