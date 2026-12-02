# Master data schema

*Phase 1 task 1. The data contract for `data/*.csv`. Kasey reviews this before Phase 2 starts.*
*Anything marked **(Q#)** depends on an open question at the end of this file.*

## Conventions (all tables)

- One CSV per table in `data/`, UTF-8, LF line endings, comma-separated, one header row, columns in the order listed.
- Empty cell = null. Only columns marked *nullable* may be empty.
- `int` = base-10 integer, may be negative (players can score below zero: 97 Drive starts do). All scoring is
  integer in every source (Drive, workbook, ESPN 2025–2026), so points are `int`.
- Rows sorted by primary key so diffs in PRs stay readable; builds and importers must write them that way.
- IDs never change and are never reused once published. Display names live in their own columns.
- Lists inside a cell use ` | ` (space, pipe, space), matching the Drive exports.
- `season` is the year the NFL season starts (2011–present).
- **Derived values are not stored**: W/L, standings, raw team scores (sum of starts), ranks, career totals and
  personal bests are computed by `build/` (Phase 3). The CSVs hold facts only.
- Every importer change to a value goes through `data/corrections.yaml` (CLAUDE.md), never by editing a CSV by hand
  after import.

### Shared value sets

| Name | Values |
|---|---|
| `franchise_id` | `BB`, `499`, `NH`, `RM`, `CC`, `Arms`, `LM`, `BR` (site team codes; see `franchises`) |
| `exhibition_id` | `BONE` (Boneheads), `KNUCK` (Knuckleheads), `ORIG` (Originalists), `EXP` (Expansionists); Pro Bowl / Futures Game sides only |
| `position` | `QB`, `RB`, `WR`, `TE`, `K`, `DST` |
| `slot` | `QB`, `RB`, `WR1`, `WR2`, `TE`, `FLEX1`, `FLEX2`, `DST`, `K` (CLAUDE.md; Drive `Position` minus the `away`/`home` prefix, upper-cased) **(Q7)** |
| `side` | `away`, `home` |
| `source` | `drive`, `workbook`, `espn`, `manual` (Issue form / hand entry) |

---

## seasons

One row per season. Filled by 2a (2011–2024, Season_Index + season Standings tabs), 2c (2025), 2d (2026+).

| Column | Type | Notes |
|---|---|---|
| `season` | int, **PK** | |
| `reg_season_weeks` | int | 13 for 2011, 14 after (Season_Index `Num Weeks`) |
| `num_teams` | int | 4 / 6 / 8 (Season_Index `Num Teams`) |
| `home_bonus` | int | Regular-season home-field bonus added to the home team's raw score. Season_Index `HFA`: 0 (2011), 5 (2012–13), 3 (2014–23), 2 (2024); ESPN `homeTeamBonus` from 2025. **(Q1)** |
| `div_a_name` | text, nullable | Standings `divaname` (e.g. 2024 `Boneheads`); null when the season had no divisions (2011) |
| `div_b_name` | text, nullable | Standings `divbname` |
| `source` | `source` | |

## franchises

One row per franchise, ever. Filled by 2a from Team_Index + CLAUDE.md quick reference.

| Column | Type | Notes |
|---|---|---|
| `franchise_id` | `franchise_id`, **PK** | |
| `name` | text | Current name (Team_Index `Name`) |
| `espn_team_id` | int, nullable | 1 Aaron's 499 · 2 CC · 3 NH · 4 RM · 6 Arms · 7 BB · 9 LM · 11 BR |
| `location` | text, nullable | Team_Index `Location` |
| `stadium` | text, nullable | Team_Index `Stadium Name` |
| `first_season` | int | |

## franchise_seasons

One row per franchise per season it played. The franchise's name *that season* and its division.
Filled by 2a/2c/2d. Names come from the workbook block headers / ESPN `teams[].name`, checked against the lineage in
`docs/data-audit.md` §2 (Drive stores every season under the current name).

| Column | Type | Notes |
|---|---|---|
| `season` | int, **PK** | → `seasons` |
| `franchise_id` | `franchise_id`, **PK** | → `franchises` |
| `team_name` | text | e.g. 2019 BR = `Humacao Flying Iguanas` |
| `division` | `a` \| `b`, nullable | From Standings `diva` / `divb`; null when no divisions |

## owners

One row per person who has owned a franchise. **No logo** (Kasey, 2026-12-02): owners exist for Owner of the Year and
for linking to teams. Filled by 2a from Owners_Index.

| Column | Type | Notes |
|---|---|---|
| `owner_id` | text, **PK** | slug of `name`, e.g. `mr-hippos`, `annie-getchagun` |
| `name` | text | Owners_Index `name` (league pseudonyms, e.g. `Mr. Hippos`) |

## owner_tenure

Week-level ownership. One row per continuous stint. Parsed from Owners_Index `ownership history`
(`CODE:wNsYYYY[,wNsYYYY]|…`; a single point = open-ended start). This is the only place ownership lives
(audit §7 bugs 1–3).

| Column | Type | Notes |
|---|---|---|
| `owner_id` | text, **PK** | → `owners` |
| `franchise_id` | `franchise_id`, **PK** | |
| `start_season` | int, **PK** | |
| `start_week` | int | |
| `end_season` | int, nullable | null = still owns |
| `end_week` | int, nullable | null iff `end_season` is null |

A week "belongs" to the owner whose stint contains it, inclusive at both ends. **(Q2)** decides whether two stints on
one franchise may overlap.

## players

One row per NFL player (or team defense) ever started. Filled by 2b from Player_Index (full names).

| Column | Type | Notes |
|---|---|---|
| `player_id` | text, **PK** | slug of full name; a second distinct player with the same slug gets `-2`, `-3`… Never reused. |
| `full_name` | text | Player_Index `Name` (e.g. `Aaron Rodgers`, `Patriots DST`) |
| `position` | `position` | Player_Index `Position` |

Player_Index `Status` and `Ranked` are not carried over **(Q8)**. Headshots live in `data/images.csv` (Phase 0),
which 2b re-keys from player name to `player_id`.

## player_aliases

Maps every non-canonical spelling (workbook abbreviations, ESPN names, Drive typos) to a player. Filled by 2b; extended
by ingest PRs. A name that matches no row, or more than one row with equal specificity, goes to `needs_alias` and fails
validation (§5 rule 6).

| Column | Type | Notes |
|---|---|---|
| `alias` | text, **PK** | exactly as it appears in the source, e.g. `J. Hurts`, `D.Hopkins` |
| `season` | int, nullable, **PK** | null = any season |
| `franchise_id` | `franchise_id`, nullable, **PK** | null = any franchise |
| `player_id` | text | → `players` |
| `source` | `source` | where the alias was seen |
| `note` | text, nullable | why, for non-obvious ones (e.g. how an `A. Brown` collision was resolved) |

Lookup: the most specific row wins (season + franchise > season > franchise > neither). This is how `A. Brown`
resolves to Antonio Brown in one team-season and A.J. Brown in another without guessing.

## games

Regular-season matchups only (weeks 1–`reg_season_weeks`). Playoffs, Pro Bowl and Futures Game never go here.
Filled by 2a (Drive Finals), 2c (workbook + ESPN 2025 pairings), 2d (ESPN).

| Column | Type | Notes |
|---|---|---|
| `game_id` | int, **PK** | Drive Finals `ID` kept for 2011–2024 (1–656); new games continue the sequence |
| `season` | int | |
| `week` | int | 1–`reg_season_weeks` |
| `away_franchise` | `franchise_id` | |
| `home_franchise` | `franchise_id` | |
| `home_bonus` | int | Bonus actually applied in this game (normally `seasons.home_bonus`; stored per game so a one-off exception stays a fact, not a code path) |
| `away_final` | int | Final score as recorded by the source |
| `home_final` | int | Final score as recorded by the source (includes `home_bonus`) |
| `source` | `source` | |

Validation (§5 rules 1–4): `away_final` = sum of away starts; `home_final` = sum of home starts + `home_bonus`;
each franchise exactly one game per week; W/L derived with the home-team-wins tie rule (§3).
Unique: (`season`, `week`, `home_franchise`), (`season`, `week`, `away_franchise`).

## starts

One row per player-start (9 per side per game). Filled by 2a (Drive Entries), 2c (workbook), 2d (ESPN).

| Column | Type | Notes |
|---|---|---|
| `game_id` | int, **PK** | → `games` |
| `side` | `side`, **PK** | |
| `slot` | `slot`, **PK** | |
| `player_id` | text | → `players` |
| `points` | int | |
| `source_ref` | text, nullable | Traceability back to the raw row: Drive Entries `ID` (`bs1`…), ESPN `playerId`, or workbook `sheet!cell` |

Season, week and franchise come from the game (no duplication). Bench and IR players are not stored.

## playoff_games

All postseason and exhibition games: playoffs, consolation games, Pro Bowl, Futures Game. Never feed standings.
Filled by 2a (DATA_Boxscore_Playoffs Final, 2011–2023), 2e (2024 from workbook panels, decisions §6), 2c (2025 from
ESPN), 2d (2026+).

| Column | Type | Notes |
|---|---|---|
| `game_id` | int, **PK** | Drive playoff `ID` kept (1–92); own sequence, independent of `games.game_id` |
| `season` | int | |
| `week` | int | 15 or 16 **(Q3)** |
| `type_code` | int | See table below |
| `away_side` | `franchise_id` or `exhibition_id` | |
| `home_side` | `franchise_id` or `exhibition_id` | Higher seed is home (§3) |
| `away_seed` | int, nullable | null for exhibitions if no seed applies |
| `home_seed` | int, nullable | |
| `hfa_adjustment` | int | Points added to the home side (Drive `HFA`, ESPN matchup `adjustment` "Playoff HFA"); 0 if none **(Q4)** |
| `away_final` | int | as recorded |
| `home_final` | int | as recorded, includes `hfa_adjustment` |
| `source` | `source` | |

**Type codes** (DATA_Boxscore_Playoffs; 8 is new, proposed here):

| Code | Meaning |
|---|---|
| 0 | Pro Bowl |
| 1 | Championship (Becker Bowl) |
| 2 | Wild Card |
| 3 | Third place |
| 5 | Fifth place |
| 6 | Consolation semifinal |
| 7 | Seventh place |
| 8 | Futures Game (new) **(Q5)** |

Code 4 is unused in the data; it is left unassigned rather than reused.

## playoff_starts

Same shape and rules as `starts`, keyed to `playoff_games`. **(Q6)** decides whether these count toward any player
totals; the schema stores them either way.

| Column | Type | Notes |
|---|---|---|
| `game_id` | int, **PK** | → `playoff_games` |
| `side` | `side`, **PK** | |
| `slot` | `slot`, **PK** | |
| `player_id` | text | → `players` |
| `points` | int | |
| `source_ref` | text, nullable | |

## transactions

The auction/keeper/rookie/bank/trade ledger, kept in the shape DATA_Transactions already uses (Draft Log reads it that
way). Filled by 2a; later by the trades/keepers Issue forms (5c).

| Column | Type | Notes |
|---|---|---|
| `transaction_id` | int, **PK** | Drive `transactionid` kept |
| `season` | int | Drive `year` |
| `week` | int | as recorded: `-1` (62 rows, all Bank), `0` (draft day: Auction, Keeper, Rookie, Bank), 1+ in-season **(Q9)** |
| `party_a` | `franchise_id` or `Auction` \| `Keeper` \| `Rookie` \| `Bank` | |
| `party_a_players` | list of `player_id`, nullable | |
| `party_a_cash` | int, nullable | |
| `party_a_picks` | list, nullable | each `<season> <franchise_id>` (Drive writes `<year> <team name>`; converted to the code) |
| `party_b` | same as `party_a` | |
| `party_b_players` | list of `player_id`, nullable | |
| `party_b_cash` | int, nullable | |
| `party_b_picks` | list, nullable | |

## award_votes

One row per vote. Filled by 2a (DATA_Awards, 2011–2023), 2c (workbook panels 2024–2025, per PLAN.md), 5c (Issue
forms, 2026+).

| Column | Type | Notes |
|---|---|---|
| `vote_id` | int, **PK** | Drive `voteid` kept; new votes continue the sequence |
| `award` | `MVP` \| `OOTY` \| `HOF` \| `BAKER` \| `CUTLER` | MVP, Owner of the Year, Hall of Fame, Baker Mayfield Award, Jay Cutler Award |
| `season` | int | Drive `award year` |
| `nominee` | text | exactly as voted (Jay Cutler nominees include non-roster entries such as `ESPN`, `Duck Hodges`) |
| `player_id` | text, nullable | set when `nominee` resolves to a player (MVP, HOF, BAKER always; CUTLER when possible) |
| `owner_id` | text, nullable | set for OOTY |
| `vote_value` | int | as recorded: MVP/OOTY 5 / 3 / 1 (OOTY also has one 0); HOF 1 = yes, 0 = no; BAKER/CUTLER 1 |
| `blurb` | text, nullable | |

Winners, point totals and Hall of Fame induction thresholds are derived in Phase 3 from rules Kasey confirms
(PLAN.md open questions); they are not stored.

## images (exists since Phase 0)

`data/images.csv`, written by `ingest/images.py`.

| Column | Type | Notes |
|---|---|---|
| `entity_type` | `team` \| `player` \| `ui` | |
| `entity_id` | text | `franchise_id`; Player_Index name (re-keyed to `player_id` in 2b); UI role (`placeholder`, `loader`, `failed-loader`, `banner`) |
| `path` | text | relative to `site/`, e.g. `assets/img/players/aaron-rodgers.png` |
| `source_drive_id` | text, nullable | null when the entity had no image URL (placeholder used) |

---

## Validation rule → table map (`docs/decisions.md` §5)

| Rule | Enforced on |
|---|---|
| 1. Recompute team-week totals from player rows | `starts` → compared to `games.*_final` |
| 2. Totals match game scores; final = raw + home bonus | `games`, `starts`, `playoff_games`, `playoff_starts` |
| 3. One regular-season game per team per week; standings from weeks 1–14 only | `games`, `franchise_seasons` |
| 4. W/L derived, home team wins ties | build only (W/L not stored) |
| 5. 9 starters per side, valid slots, game IDs match week/teams | `starts`, `playoff_starts` |
| 6. Unknown/ambiguous names fail with `needs_alias` | importers + `player_aliases` |
| 7. Two sources for one week → report differences | importers (ESPN vs workbook) |

Plus referential integrity: every foreign key above resolves; every franchise in a game has a `franchise_seasons` row
for that season; owner tenures reference existing owners and franchises.

---

## Open questions for Kasey

**Q1. Regular-season home bonus by season.** Season_Index `HFA` is 0 (2011), 5 (2012–13), 3 (2014–23), 2 (2024), and
Drive finals equal starts + that value in 650 of 656 games. decisions.md §3 only states +2 (ESPN). OK to record the
per-season values in `seasons.home_bonus` and add them to §3?

**Q2. CC ownership 2017–2019.** Owners_Index gives Mr. Coalition `CC:w1s2011` (open-ended, no gap) and Annie Getchagun
`CC:w3s2017,w7s2019`. Either Mr. Coalition's history is missing a gap, or CC had two owners at once. Which, and what
should Mr. Coalition's stints be?

**Q3. Playoff weeks.** Drive's playoff Final tab has no week column. 2011–2018 show each type twice per season (e.g. two
Championship rows) and 2019+ mostly once. Are the pre-2019 pairs two-week (week 15 + week 16) games? If so, which row
is which week, or should `week` be derived some other way? (Related: the "playoff format by year" open question in
PLAN.md.)

**Q4. 2020 Wild Card HFA of 47** (game 60, BR @ CC). The §3 formula caps at 17. Data error, or was the rule different in
2020?

**Q5. Futures Game type code.** Proposed `8`. OK? And which seasons had a Futures Game (only 2024 is documented)?

**Q6. Pro Bowl / Futures Game starts** (already in PLAN.md open questions): stored in `playoff_starts` regardless; only
the totals they feed is open.

**Q7. 2025+ lineup slots.** ESPN's lineup is QB, RB, WR, **WR/TE** (slot 5), TE, FLEX ×2, D/ST, K, still 9 starters. Map
ESPN WR/TE → `WR2` (keeps one slot list for all seasons), or add a `WRTE` slot from 2025?

**Q8. Player_Index `Status` and `Ranked` columns.** What do they mean, and does any page need them? Dropped unless
needed.

**Q9. Transactions `week = -1`.** 62 Bank rows use week −1 (week 0 also has Bank rows). Is −1 "before the draft"
(e.g. starting budget) vs 0 "draft day"? Stored as recorded either way; this only affects how the Draft Log labels them.

## Findings for Phase 2a (not schema questions)

- Regular-season finals that don't equal starts + `home_bonus`: games 171, 274, 491, 612, 613, 615. Games 612/613/615
  are the 2024 corrections in decisions §6; 171, 274 and 491 are new and will appear in the 2a reconciliation report.
- Playoff finals that don't equal starts (+ HFA for home): games 62 (2020 Championship, home off by 1) and 73 (2021
  Fifth place, away off by 3).
