"""Phase 2a: Drive exports (2011–2024) -> master CSVs in data/; then 2025 (ingest/recent_seasons.py, Phase 2c).

Usage:  python -m ingest.drive            # writes data/*.csv, the import log and the reconciliation report

Reads only data/raw/ (read-only). Values are imported as recorded; known data errors are fixed later through
data/corrections.yaml (Phase 2e), and until then are listed in data/known_issues.yaml so validation stays green.

Sources -> tables (docs/schema.md):
  Season_Index + season Standings     -> seasons, franchise_seasons (divisions)
  Team_Index (+ audit §2 lineage)      -> franchises, franchise_seasons (per-season names)
  Owners_Index                         -> owners, owner_tenure
  Player_Index (+ saved ESPN starters) -> players (ingest/players.py; Kasey: built here in 2a)
  DATA_Boxscore Finals / Entries       -> games / starts
  DATA_Boxscore_Playoffs Final/Entries -> playoff_games / playoff_starts (weeks per decisions §3)
  DATA_Transactions                    -> transactions
  DATA_Awards                          -> award_votes

Outputs besides data/*.csv:
  docs/reconciliation/drive-vs-workbook.md   committed: per team-season Drive vs workbook totals (PLAN 2a)
  reports/phase2/drive_import.md             gitignored: every note the importer made
  reports/needs_alias.csv                    gitignored: unresolved names (fails validation, rule R6)
"""

from __future__ import annotations

import json
import re
import sys
from collections import defaultdict
from pathlib import Path

from ingest import budgets, forms, players, recent_seasons, workbook_awards, workbook_playoffs
from ingest.common import DATA, RAW, REPORTS, ROOT, norm, read_kv, read_table, slug, write_table

DRIVE = RAW / "drive"
IDX = DRIVE / "indexes"
RECON = ROOT / "docs" / "reconciliation" / "drive-vs-workbook.md"
IMPORT_LOG = REPORTS / "phase2" / "drive_import.md"
NEEDS_ALIAS = REPORTS / "needs_alias.csv"
QUESTIONS = REPORTS / "player_questions.json"  # ESPN players to confirm; listed as checkboxes on the ingest PR

# CLAUDE.md quick reference.
ESPN_TEAM_ID = {"499": 1, "CC": 2, "NH": 3, "RM": 4, "Arms": 6, "BB": 7, "LM": 9, "BR": 11}
EXHIBITION_CODES = {"Boneheads": "BONE", "Knuckleheads": "KNUCK", "Originalists": "ORIG", "Expansionists": "EXP"}
AWARD_CODES = {
    "MVP": "MVP",
    "Owner of the Year": "OOTY",
    "Hall of Fame": "HOF",
    "Baker Mayfield Award": "BAKER",
    "Jay Cutler Award": "CUTLER",
}
SLOT_MAP = {"qb": "QB", "rb": "RB", "wr1": "WR", "wr2": "WRTE", "te": "TE", "flex1": "FLEX1", "flex2": "FLEX2",
            "dst": "DST", "k": "K"}  # fmt: skip
# docs/data-audit.md §2 franchise lineage: (franchise, first season, last season, name). Seasons not listed use the
# current Team_Index name. Checked against the workbook's per-season TEAM: headers in the reconciliation report.
LINEAGE = [
    ("BB", 2012, 2012, "Contenders"),
    ("BB", 2013, 2013, "Bench Warmers"),
    ("BB", 2014, 2014, "Highland KS Josh Beaters"),
    ("BB", 2015, 2015, "Highland KS Becker Beaters"),
    ("BB", 2016, 2017, "Holton KS Becker Beaters"),
    ("BB", 2018, 2023, "USA Becker Beaters"),
    ("499", 2011, 2012, "Team Immortals"),
    ("NH", 2011, 2012, "I Will Win"),
    ("BR", 2019, 2019, "Humacao Flying Iguanas"),
    ("BR", 2020, 2022, "Lanco Barn Raisers"),
]
# Aliases for names in Drive that don't match Player_Index exactly. Only unambiguous typos belong here.
DRIVE_ALIASES = [
    {
        "alias": "Jahon Dotson",
        "player_id": "jahan-dotson",
        "note": "Typo in DATA_Transactions; the only Dotson in Player_Index is Jahan Dotson",
    },
]
# Playoff weeks (decisions §3, Kasey 2026-12-02). Two rows with the same season, type and sides are a two-week game.
WILD_CARD_ROUND_TYPES = {2, 6}  # Wild Card and consolation semis: first playoff week
PRO_BOWL_WEEK = 17
FUTURES_WEEK = 18


class Importer:
    def __init__(self) -> None:
        self.notes: list[str] = []
        self.needs_alias: list[dict[str, str]] = []
        self.tables: dict[str, list[dict]] = {}

    def note(self, msg: str) -> None:
        self.notes.append(msg)

    # ------------------------------------------------------------ reference tables
    def build_reference(self) -> None:
        teams = read_table(IDX / "DATA_Team_Index - Index.csv")
        self.team_code = {t["Name"]: t["Short Code"] for t in teams}
        self.side_code = {**self.team_code, **EXHIBITION_CODES}
        self.current_name = {t["Short Code"]: t["Name"] for t in teams}

        index_rows = read_table(IDX / "DATA_Player_Index - Index.csv")
        self.player_id: dict[str, str] = {}
        rows = []
        for p in index_rows:
            pid = slug(p["Name"])
            n = 2
            while pid in {r["player_id"] for r in rows}:
                pid = f"{slug(p['Name'])}-{n}"
                n += 1
            self.player_id[p["Name"]] = pid
            rows.append({"player_id": pid, "full_name": p["Name"], "position": p["Position"]})
        # the committed players.csv keeps a player linked to his ESPN id when ESPN renames him
        self.tables["players"] = players.build(rows, previous=DATA / "players.csv")
        self.tables["player_aliases"] = [
            {
                "alias": a["alias"],
                "season": None,
                "franchise_id": None,
                "player_id": a["player_id"],
                "source": "drive",
                "note": a["note"],
            }  # fmt: skip
            for a in DRIVE_ALIASES
        ]
        self.alias = {a["alias"]: a["player_id"] for a in DRIVE_ALIASES}
        # Each importer owns only its own source's alias rows; keep the rest (e.g. workbook aliases from 2b).
        existing = DATA / "player_aliases.csv"
        for r in read_table(existing) if existing.exists() else []:
            if r["source"] != "drive":
                self.tables["player_aliases"].append(
                    {
                        **r,
                        "season": int(r["season"]) if r["season"] else None,
                        "franchise_id": r["franchise_id"] or None,
                        "note": r["note"] or None,
                    }  # fmt: skip
                )

        owners = read_table(IDX / "DATA_Owners_Index - Index.csv")
        self.owner_id = {o["name"]: slug(o["name"]) for o in owners}
        self.tables["owners"] = [{"owner_id": slug(o["name"]), "name": o["name"]} for o in owners]
        self.tables["owner_tenure"] = [t for o in owners for t in self.parse_tenure(o)]

    def resolve(self, name: str, where: str) -> str | None:
        pid = self.player_id.get(name) or self.alias.get(name)
        if pid is None:
            self.needs_alias.append({"name": name, "where": where})
        return pid

    def parse_tenure(self, owner: dict[str, str]) -> list[dict]:
        """`CODE:wNsYYYY[,wNsYYYY]|…`; a single point is an open-ended stint (audit §7 bug 2)."""
        out = []
        for stint in filter(None, owner["ownership history"].split("|")):
            code, _, span = stint.partition(":")
            points = [re.fullmatch(r"w(\d+)s(\d{4})", p.strip()) for p in span.split(",")]
            if not code or not points or not all(points) or len(points) > 2:
                self.note(f"Owners_Index {owner['name']!r}: can't parse stint {stint!r}")
                continue
            (sw, ss), end = points[0].groups(), points[1].groups() if len(points) == 2 else (None, None)
            out.append(
                {
                    "owner_id": slug(owner["name"]),
                    "franchise_id": code,
                    "start_season": int(ss),
                    "start_week": int(sw),
                    "end_season": int(end[1]) if end[1] else None,
                    "end_week": int(end[0]) if end[0] else None,
                }
            )
        return out

    def team_name(self, code: str, season: int) -> str:
        for f, first, last, name in LINEAGE:
            if f == code and first <= season <= last:
                return name
        return self.current_name[code]

    # ------------------------------------------------------------ seasons / franchises
    def build_seasons(self) -> None:
        self.season = {}
        seasons, fseasons = [], []
        finals = read_table(IDX / "DATA_Boxscore - Finals.csv")
        played: dict[int, set[str]] = defaultdict(set)
        for g in finals:
            played[int(g["Year"])] |= {self.team_code[g["Away Team"]], self.team_code[g["Home Team"]]}
        for s in read_table(IDX / "DATA_Season_Index - Index.csv"):
            year = int(s["Year"])
            st = read_kv(DRIVE / "seasons" / f"DATA_{year} - Standings.csv")
            div = {code: d for d in ("a", "b") for code in filter(None, st.get(f"div{d}", "").split("|"))}
            has_divs = bool(st.get("diva")) and bool(st.get("divb"))
            row = {
                "season": year,
                "reg_season_weeks": int(s["Num Weeks"]),
                "num_teams": int(s["Num Teams"]),
                "home_bonus": int(s["HFA"]),
                "div_a_name": (st.get("divaname") or "Division A") if has_divs else None,
                "div_b_name": (st.get("divbname") or "Division B") if has_divs else None,
                "source": "drive",
            }
            if has_divs and not (st.get("divaname") and st.get("divbname")):
                self.note(f"{year}: Standings has divisions but no divaname/divbname; used 'Division A'/'Division B'")
            seasons.append(row)
            self.season[year] = row
            for code in sorted(played[year]):
                d = div.get(code) if has_divs else None
                if has_divs and d is None:
                    self.note(f"{year}: {code} is in no division list (diva/divb)")
                fseasons.append(
                    {"season": year, "franchise_id": code, "team_name": self.team_name(code, year), "division": d}
                )
        self.tables["seasons"] = seasons
        self.tables["franchise_seasons"] = fseasons
        first = {c: min(y for y, cs in played.items() if c in cs) for c in self.current_name}
        teams = read_table(IDX / "DATA_Team_Index - Index.csv")
        self.tables["franchises"] = [
            {
                "franchise_id": t["Short Code"],
                "name": t["Name"],
                "espn_team_id": ESPN_TEAM_ID.get(t["Short Code"]),
                "location": t["Location"] or None,
                "stadium": t["Stadium Name"] or None,
                "first_season": first[t["Short Code"]],
            }
            for t in teams
        ]

    # ------------------------------------------------------------ games
    def _starts(self, entries: list[dict], games: dict[int, dict], label: str) -> list[dict]:
        out = []
        for e in entries:
            gid = int(e["Game ID"])
            side, slot = e["Position"][:4], SLOT_MAP.get(e["Position"][4:])
            if side not in ("away", "home") or slot is None:
                self.note(f"{label} entry {e['ID']}: unknown position {e['Position']!r}")
                continue
            g = games.get(gid)
            if g is None:
                self.note(f"{label} entry {e['ID']}: game {gid} not in Finals")
            elif label == "regular" and (int(e["Year"]), int(e["Week"])) != (g["season"], g["week"]):
                self.note(
                    f"regular entry {e['ID']}: says {e['Year']} wk {e['Week']} but game {gid} is "
                    f"{g['season']} wk {g['week']} in Finals"
                )
            team = self.side_code.get(e[f"{side.capitalize()} Team"])
            if g is not None and team != g[f"{side}_franchise" if label == "regular" else f"{side}_side"]:
                self.note(f"{label} entry {e['ID']}: {side} team {team} != game {gid}'s")
            pid = self.resolve(e["Player Name"], f"{label} entry {e['ID']}")
            if e["Player Position"] and pid and e["Player Position"] != self._position(pid):
                self.note(
                    f"{label} entry {e['ID']}: {e['Player Name']} listed as {e['Player Position']} "
                    f"(Player_Index: {self._position(pid)}), slot {slot}, {e['Year']}"
                )
            out.append(
                {
                    "game_id": gid,
                    "side": side,
                    "slot": slot,
                    "player_id": pid,
                    "points": int(e["Points"]),
                    "source_ref": e["ID"],
                }
            )
        return out

    def _position(self, pid: str) -> str:
        if not hasattr(self, "_pos"):
            self._pos = {p["player_id"]: p["position"] for p in self.tables["players"]}
        return self._pos[pid]

    def build_games(self) -> None:
        games = {}
        for g in read_table(IDX / "DATA_Boxscore - Finals.csv"):
            year = int(g["Year"])
            games[int(g["ID"])] = {
                "game_id": int(g["ID"]),
                "season": year,
                "week": int(g["Week"]),
                "away_franchise": self.team_code[g["Away Team"]],
                "home_franchise": self.team_code[g["Home Team"]],
                "home_bonus": self.season[year]["home_bonus"],
                "away_final": int(g["Away Team Score"]),
                "home_final": int(g["Home Team Score"]),
                "source": "drive",
            }
        self.tables["games"] = list(games.values())
        self.tables["starts"] = self._starts(read_table(IDX / "DATA_Boxscore - Entries.csv"), games, "regular")

    def playoff_week(self, row: dict, rows_same_type: list[dict]) -> int:
        """decisions §3 + Kasey's 2019–2023 confirmation. See tests/test_drive.py for the full table."""
        year, typ = int(row["Year"]), int(row["Type"])
        first = self.season[year]["reg_season_weeks"] + 1
        if typ == 0:
            return PRO_BOWL_WEEK
        if typ == 8:
            return FUTURES_WEEK
        sides = (row["Away Team"], row["Home Team"])
        legs = [r for r in rows_same_type if (r["Away Team"], r["Home Team"]) == sides]
        if len(legs) == 2:  # two-week game: earlier row is the first week
            return first if int(row["ID"]) == min(int(r["ID"]) for r in legs) else first + 1
        if len(legs) > 2:
            self.note(f"playoff {year} type {typ}: {len(legs)} rows with the same sides")
        return first if typ in WILD_CARD_ROUND_TYPES else first + 1

    def build_playoffs(self) -> None:
        finals = read_table(IDX / "DATA_Boxscore_Playoffs - Final.csv")
        by_type: dict[tuple[str, str], list[dict]] = defaultdict(list)
        for r in finals:
            by_type[(r["Year"], r["Type"])].append(r)
        games = {}
        for r in finals:
            games[int(r["ID"])] = {
                "game_id": int(r["ID"]),
                "season": int(r["Year"]),
                "week": self.playoff_week(r, by_type[(r["Year"], r["Type"])]),
                "type_code": int(r["Type"]),
                "away_side": self.side_code[r["Away Team"]],
                "home_side": self.side_code[r["Home Team"]],
                "away_seed": int(r["Away Seed"]) if r["Away Seed"] else None,
                "home_seed": int(r["Home Seed"]) if r["Home Seed"] else None,
                "hfa_adjustment": int(r["HFA"] or 0),
                "away_final": int(r["Away Team Score"]),
                "home_final": int(r["Home Team Score"]),
                "source": "drive",
            }
        self.tables["playoff_games"] = list(games.values())
        entries = read_table(IDX / "DATA_Boxscore_Playoffs - Entries.csv")
        self.tables["playoff_starts"] = self._starts(entries, games, "playoff")

    # ------------------------------------------------------------ ledger + awards
    def build_transactions(self) -> None:
        rows = []
        for t in read_table(IDX / "DATA_Transactions - Sheet1.csv"):
            row = {"transaction_id": int(t["transactionid"]), "season": int(t["year"]), "week": int(t["week"])}
            for p in ("a", "b"):
                party = t[f"party {p}"]
                row[f"party_{p}"] = self.team_code.get(party, party)
                names = [n.strip() for n in t[f"party {p} players"].split("|") if n.strip()]
                pids = [self.resolve(n, f"transaction {t['transactionid']}") for n in names]
                row[f"party_{p}_players"] = [x for x in pids if x] or None
                row[f"party_{p}_cash"] = int(t[f"party {p} cash"]) if t[f"party {p} cash"] else None
                picks = []
                for pick in filter(None, (x.strip() for x in t[f"party {p} picks"].split("|"))):
                    m = re.fullmatch(r"(\d{4}) (.+)", pick)
                    code = self.team_code.get(m.group(2)) if m else None
                    if code is None:
                        self.note(f"transaction {t['transactionid']}: can't read pick {pick!r}; kept as written")
                        picks.append(pick)
                    else:
                        picks.append(f"{m.group(1)} {code}")
                row[f"party_{p}_picks"] = picks or None
            rows.append(row)
        self.tables["transactions"] = rows

    def build_awards(self) -> None:
        rows = []
        for v in read_table(IDX / "DATA_Awards - Sheet1.csv"):
            award = AWARD_CODES[v["award name"]]
            name = v["name"]
            pid = oid = None
            if award == "OOTY":
                oid = self.owner_id.get(name)
                if oid is None:
                    self.note(f"vote {v['voteid']}: OOTY nominee {name!r} is not an owner")
            elif award == "CUTLER":
                pid = self.player_id.get(name) or self.alias.get(name)  # free text allowed (e.g. "ESPN")
            else:
                pid = self.resolve(name, f"vote {v['voteid']}")
            rows.append(
                {
                    "vote_id": int(v["voteid"]),
                    "award": award,
                    "season": int(v["award year"]),
                    "nominee": name,
                    "player_id": pid,
                    "owner_id": oid,
                    "vote_value": int(v["vote value"]),
                    "blurb": v["blurb"] or None,
                }
            )
        self.tables["award_votes"] = rows

    # ------------------------------------------------------------ reconciliation (PLAN 2a)
    def reconcile(self) -> str:
        import openpyxl

        from ingest.workbook import WORKBOOK, read_blocks

        wb = openpyxl.load_workbook(WORKBOOK, read_only=True, data_only=True)
        drive_week: dict[tuple[int, str, int], int] = defaultdict(int)
        games = {g["game_id"]: g for g in self.tables["games"]}
        for s in self.tables["starts"]:
            g = games[s["game_id"]]
            drive_week[(g["season"], g[f"{s['side']}_franchise"], g["week"])] += s["points"]
        lines = [
            "# Drive vs workbook reconciliation, 2011–2024",
            "",
            "*Generated by `python -m ingest.drive`; do not hand-edit.* Drive = Σ DATA_Boxscore Entries points per",
            "team-season (raw, no home bonus). Workbook = Σ player-row weekly points in",
            "`Weekly Scoring All Seasons.xlsx`, recomputed from player rows (SUM cells ignored), weeks",
            "1–`reg_season_weeks` only. Expected per-season",
            "differences ≤ 16 pts (docs/data-audit.md §3). Workbook blocks are matched to franchises by the audit §2",
            "lineage name for that season (ignoring case and punctuation).",
            "",
        ]
        summary, week_diffs, name_issues = [], [], []
        for year, s in sorted(self.season.items()):
            blocks = read_blocks(year, wb=wb)
            members = [fs for fs in self.tables["franchise_seasons"] if fs["season"] == year]
            for b in blocks:
                for p in b.problems:
                    name_issues.append(f"{year} {b.header} {p}")
            by_name = {norm(b.header): b for b in blocks}
            for fs in members:
                code, name = fs["franchise_id"], fs["team_name"]
                b = by_name.get(norm(name))
                if b is None:
                    name_issues.append(
                        f"{year} {code}: lineage name {name!r} not found among workbook headers "
                        f"{[x.header for x in blocks]}"
                    )
                    continue
                if b.header.strip() != name and b.header.strip().upper() != name.upper():
                    name_issues.append(f"{year} {code}: workbook writes {b.header!r}, lineage {name!r}")
                weeks = range(1, s["reg_season_weeks"] + 1)
                d_tot = sum(drive_week[(year, code, w)] for w in weeks)
                w_tot = sum(b.week_total(w) for w in weeks)
                summary.append((year, code, name, d_tot, w_tot))
                for w in weeks:
                    dv, wv = drive_week[(year, code, w)], b.week_total(w)
                    if dv != wv:
                        week_diffs.append((year, w, code, dv, wv))
        worst = max((abs(d - w) for *_, d, w in summary), default=0)
        n_diff = sum(1 for *_, d, w in summary if d != w)
        lines += [
            f"**{len(summary)} team-seasons compared; {n_diff} differ; largest difference {worst:g} pts.**",
            "",
            "## Team-season totals",
            "",
            "| Season | Franchise | Name that season | Drive | Workbook | Drive − Workbook |",
            "|---|---|---|---:|---:|---:|",
        ]
        for year, code, name, d, w in summary:
            diff = d - w
            lines.append(f"| {year} | {code} | {name} | {d:g} | {w:g} | {'' if diff == 0 else f'{diff:+g}'} |")
        lines += [
            "",
            f"## Team-weeks that differ ({len(week_diffs)})",
            "",
            "| Season | Week | Franchise | Drive | Workbook | Drive − Workbook |",
            "|---|---:|---|---:|---:|---:|",
        ]
        lines += [f"| {y} | {w} | {c} | {d:g} | {wv:g} | {d - wv:+g} |" for y, w, c, d, wv in week_diffs]
        lines += ["", f"## Name and layout notes ({len(name_issues)})", ""]
        lines += [f"- {n}" for n in name_issues] or ["- None."]
        return "\n".join(lines) + "\n"

    # ------------------------------------------------------------ run
    def build_all(self) -> None:
        from ingest import corrections

        self.build_reference()
        self.build_seasons()
        self.build_games()
        self.build_playoffs()
        self.build_transactions()
        self.build_awards()
        panel_seasons = workbook_awards.build(self.tables, self.note)  # 2024+ from the workbook panels (Phase 2c)
        # Issue forms (Phase 5c): award votes for seasons without panels now, the rest in the budget ledger
        names = workbook_awards.Names(self.tables["players"], self.tables["owners"], self.tables["owner_tenure"])
        self.forms = forms.Submissions(names)
        forms.build_awards(self.tables, self.forms, set(panel_seasons))
        # 2024 playoffs + 2024/2025 Pro Bowl and Futures Game from the workbook panels (Phase 2e); 2025's run right
        # after that season's ESPN playoffs so playoff game_ids stay in date order.
        self.playoff_panels = workbook_playoffs.PlayoffPanels(self.tables, self.note, self.team_name)
        self.playoff_panels.run(2024)
        self.recent_seasons = recent_seasons.build(
            self.tables, self.note, self.team_name, after=self.playoff_panels.run
        )  # 2025 workbook (Phase 2c), 2026+ ESPN (2d)
        corrections.apply(self.tables, corrections.load(), self.note)
        # 2025+ budget ledger (workbook + ESPN drafts) and the check of every season against the workbook budgets
        self.budgets = budgets.build(self.tables, self.note, self.team_name, forms=self.forms)

    def run(self, data_dir: Path = DATA, reconcile: bool = True) -> None:
        self.build_all()
        for name, rows in self.tables.items():
            write_table(name, rows, data_dir)
        if reconcile:
            RECON.parent.mkdir(parents=True, exist_ok=True)
            RECON.write_text(self.reconcile(), encoding="utf-8", newline="\n")
            self.recent_seasons.write_recon()
            self.playoff_panels.write_recon()
            self.budgets.write_recon()
            self.forms.write_recon()
        IMPORT_LOG.parent.mkdir(parents=True, exist_ok=True)
        IMPORT_LOG.write_text(
            "# Drive import notes\n\n" + "\n".join(f"- {n}" for n in self.notes) + "\n", encoding="utf-8"
        )
        if self.needs_alias:
            write_needs_alias(self.needs_alias)
        elif NEEDS_ALIAS.exists():
            NEEDS_ALIAS.unlink()


def write_needs_alias(rows: list[dict[str, str]]) -> None:
    import csv

    NEEDS_ALIAS.parent.mkdir(parents=True, exist_ok=True)
    with NEEDS_ALIAS.open("w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=["name", "where"], lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main() -> int:
    QUESTIONS.unlink(missing_ok=True)
    imp = Importer()
    try:
        imp.run()
    except players.PlayerIdentityError as e:
        if e.questions:
            QUESTIONS.parent.mkdir(parents=True, exist_ok=True)
            QUESTIONS.write_text(json.dumps(e.questions, indent=1), encoding="utf-8", newline="\n")
        raise
    counts = ", ".join(f"{k} {len(v)}" for k, v in imp.tables.items())
    print(f"drive: wrote {counts}")
    print(f"drive: {len(imp.notes)} import notes -> {IMPORT_LOG.relative_to(ROOT)}")
    print(f"drive: reconciliation -> {RECON.relative_to(ROOT)}")
    if imp.needs_alias:
        print(f"drive: {len(imp.needs_alias)} unresolved names -> {NEEDS_ALIAS.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
