# Master data schema

*Phase 1 task 1. The data contract for `data/*.csv`. Reviewed by Kasey 2026-12-02; answers to Q1–Q9 are recorded at
the end of this file and the league rules they confirmed are in `docs/decisions.md` §3.*

## Conventions (all tables)

- One CSV per table in `data/`, UTF-8, LF line endings, comma-separated, one header row, columns in the order listed.
- Empty cell = null. Only columns marked *nullable* may be empty.
- `int` = base-10 integer, may be negative (players can score below zero: 97 Drive starts do). All scoring is
  integer in every source (Drive, workbook, ESPN 2025–2026), so points are `int`.
- Rows sorted by primary key so diffs in PRs stay readable; builds and importers must write them that way. Empty sorts
  first, integers numerically, text as plain strings (so `slot` sorts `DST, FLEX1, FLEX2, K, QB, RB, TE, WR, WRTE`).
  `python -m ingest.validate` enforces it (rule S5).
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
| `slot` | `QB`, `RB`, `WR`, `WRTE`, `TE`, `FLEX1`, `FLEX2`, `DST`, `K`. `WRTE` is the WR/TE slot (decisions §3). Drive `wr1` → `WR`, `wr2` → `WRTE` (Drive only ever has WRs there); other Drive positions drop the `away`/`home` prefix and are upper-cased. ESPN slot map is documented in 2d. |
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
| `home_bonus` | int | Regular-season home-field bonus added to the home team's raw score; varies by season (decisions §3). Season_Index `HFA`: 0 (2011), 5 (2012–13), 3 (2014–23), 2 (2024); ESPN `homeTeamBonus` from 2025. |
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

A week belongs to every owner whose stint contains it, inclusive at both ends. **Stints on one franchise may overlap:**
co-owners are allowed (CC 2017 wk 3 – 2019 wk 7: Mr. Coalition and Annie Getchagun; decisions §3).

## players

One row per NFL player (or team defense) ever started. Built by `ingest/players.py` (run by `ingest.drive`) from
Player_Index (full names) plus every starter in the saved ESPN weekly JSON (Kasey, 2026-12-03).

| Column | Type | Notes |
|---|---|---|
| `player_id` | text, **PK** | slug of full name; a second distinct player with the same slug gets `-2`, `-3`… Never reused, never changed (Matthew Stafford keeps `matt-stafford`). |
| `full_name` | text | Player_Index `Name` (e.g. `Aaron Rodgers`, `Patriots DST`); ESPN's `fullName` for ESPN-only players and for the players linked in `data/espn_links.yaml` (Kasey: use ESPN's spelling, e.g. `Hollywood Brown`). |
| `position` | `position` | Player_Index `Position` / ESPN `defaultPositionId`: the player's main position. Slot eligibility is checked against it; seasons where he played elsewhere need a `position_exception` (see Corrections file). |
| `espn_id` | int, nullable, unique | ESPN player id (negative for D/ST). Set for everyone who started in a saved ESPN week; blank for players last started before 2025. Linked by identical name + position, or by `data/espn_links.yaml` for different spellings; once linked, kept from the committed `players.csv` when ESPN renames the player (same `player_id` and name). |
| `source` | `source` | `drive` (Player_Index) or `espn` (first started in 2025 or later, not in Player_Index). |

Player_Index `Status` and `Ranked` are not carried over: they were Apps Script processing/sort flags (Kasey). Headshots live in `data/images.csv` (Phase 0),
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
| `away_final` | int | Final score as recorded by the source (2025: ESPN matchup `totalPoints`; the starts come from the workbook, so R2 checks one against the other) |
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
| `player_id` | text, nullable | → `players`. Blank only for a slot the owner left empty, which scores 0 (decisions §6 2025; validate R5) |
| `points` | int | |
| `source_ref` | text, nullable | Traceability back to the raw row: Drive Entries `ID` (`bs1`…), ESPN `playerId`, or workbook `sheet!cell` (`2025!K148`; corrections find a start by it) |

Season, week and franchise come from the game (no duplication). Bench and IR players are not stored.

## playoff_games

All postseason and exhibition games: playoffs, consolation games, Pro Bowl, Futures Game. Never feed standings.
Filled by 2a (DATA_Boxscore_Playoffs Final, 2011–2023), 2e (2024 playoffs and the 2024–2025 Pro Bowl / Futures Game
from the workbook panels, the 2024 consolation/third-place games from ESPN, `ingest/workbook_playoffs.py`, decisions §6), 2c (2025 from ESPN), 2d (2026+). Game IDs after
Drive's 1–92 are assigned in date order. Pro Bowl: `BONE` away, `KNUCK` home, seed 1 for the division of the overall #1
seed (as Drive stores 2015–2023). Futures Game: `EXP` away, `ORIG` home, no seeds.

| Column | Type | Notes |
|---|---|---|
| `game_id` | int, **PK** | Drive playoff `ID` kept (1–92); own sequence, independent of `games.game_id` |
| `season` | int | |
| `week` | int | Week played. Two-week games (2011–2018) are two rows with the same type and sides: the earlier Drive row is the first week (14 in 2011, 15 in 2012–2018), the later row the second (15 in 2011, 16 in 2012–2018). Futures Game = week 18. |
| `type_code` | int | See table below |
| `away_side` | `franchise_id` or `exhibition_id` | |
| `home_side` | `franchise_id` or `exhibition_id` | Higher seed is home (§3): #1 is highest, so `home_seed` < `away_seed` |
| `away_seed` | int, nullable | null for exhibitions if no seed applies |
| `home_seed` | int, nullable | |
| `hfa_adjustment` | int | Points added to the home side (Drive `HFA`, ESPN matchup `adjustment` "Playoff HFA"); 0 if none. Stored as recorded; the 5 + 3×Δwins (max 17) formula is validated only from 2021 (decisions §3). |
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
| 8 | Futures Game (new; week 18, not every season, first known 2024) |

Code 4 is unused in the data; it is left unassigned rather than reused.

From ESPN (2024+, `ingest/recent_seasons.py` `playoff_type`; decisions §3, Kasey 2026-12-04): week 15 winners bracket
= 2 (semifinal); week 15 losers consolation ladder = **5 (seeds 5 v 6) and 7 (seeds 7 v 8)**, the real fifth- and
seventh-place games; week 16 winners bracket = 1, winners consolation ladder = 3. Week-16 losers-ladder games are
ESPN-only filler (ESPN won't schedule 5th/7th in week 15 alongside a week-16 final) and are **not stored**. So from
2024 there is no type 6. Seeds are ESPN `playoffSeed` (5–8 for the consolation teams), `hfa_adjustment` the home
side's matchup `adjustment`.

## playoff_starts

Same shape and rules as `starts`, keyed to `playoff_games`. Pro Bowl (type 0) starts are stored but **excluded from
player point totals**; a Pro Bowl appearance counts as a postseason award (decisions §3). Futures Game (type 8) starts count
toward neither player point totals nor player awards (decisions §3).

| Column | Type | Notes |
|---|---|---|
| `game_id` | int, **PK** | → `playoff_games` |
| `side` | `side`, **PK** | |
| `slot` | `slot`, **PK** | |
| `player_id` | text, nullable | → `players`. Blank only for a slot the owner left empty, which scores 0 (decisions §6 2025; validate R5) |
| `points` | int | |
| `source_ref` | text, nullable | |

## transactions

The auction/keeper/rookie/bank/trade ledger, kept in the shape DATA_Transactions already uses (Draft Log reads it that
way). 2011–2024 from Drive (2a); 2025+ from the workbook and the saved ESPN drafts (`ingest/budgets.py`, checked
against every workbook budget checkpoint in `docs/reconciliation/budgets.md`); plus the Trade, Keepers and Cash Issue
forms (5c, `ingest/forms.py`) where the workbook doesn't have the data (`docs/reconciliation/forms.md`). A Cash form is a
row with `Bank` as `party_b`.

| Column | Type | Notes |
|---|---|---|
| `transaction_id` | int, **PK** | Drive `transactionid` kept |
| `season` | int | Drive `year` |
| `week` | int | as recorded: `-1` = January 1 annual budget rollover (all Bank rows); `0` = offseason and draft day (transfer portal, Rookie, Keeper, Auction, in that order by `transaction_id`, and in earlier years the Bank rollover after the draft); 1+ in-season (decisions §3). |
| `party_a` | `franchise_id` or `Auction` \| `Keeper` \| `Rookie` \| `Bank` \| `Portal` | `Portal` = the sophomore transfer portal (2025+): the team pays its winning bid to `Portal` for the player. A portal win is two rows: that payment, and the trade of the winner's rookie pick for the player. A `Keeper`/`Auction` row with no players is an adjustment that matches a workbook checkpoint (listed in the reconciliation). |
| `party_a_players` | list of `player_id`, nullable | |
| `party_a_cash` | int, nullable | |
| `party_a_picks` | list, nullable | each `<season> <franchise_id>` (Drive writes `<year> <team name>`; converted to the code). The franchise is the pick's original owner. 2026+ Rookie rows carry the pick used. |
| `party_b` | same as `party_a` | |
| `party_b_players` | list of `player_id`, nullable | |
| `party_b_cash` | int, nullable | |
| `party_b_picks` | list, nullable | |

## award_votes

One row per vote. Filled by 2a (DATA_Awards, 2011–2023), 2c (workbook panels 2024–2025, `ingest/workbook_awards.py`,
proven on 2023), 5c (Award ballot / Award winner Issue forms, for seasons without workbook panels).

| Column | Type | Notes |
|---|---|---|
| `vote_id` | int, **PK** | Drive `voteid` kept; new votes continue the sequence |
| `award` | `MVP` \| `OOTY` \| `HOF` \| `BAKER` \| `CUTLER` \| `ROOKIE` | MVP, Owner of the Year, Hall of Fame, Baker Mayfield Award, Jay Cutler Award, Kareem Hunt Rookie of the Year (from 2025; Kasey 2026-12-03) |
| `season` | int | Drive `award year` |
| `nominee` | text | exactly as voted (Jay Cutler nominees include non-roster entries such as `ESPN`, `Duck Hodges`; from 2024 the workbook panel text, e.g. `Bills - Taylor Rapp, Safety`, not reformatted). OOTY: the owner's display name (`owners.name`, e.g. `Mr. Moose`), also for 2024+ where the panels write real names |
| `player_id` | text, nullable | set when `nominee` resolves to a player (MVP, HOF, BAKER always; CUTLER when possible) |
| `owner_id` | text, nullable | set for OOTY |
| `vote_value` | number | as recorded: MVP/OOTY 5 / 3 / 1 (OOTY also has one 0; 2024 MVP has 0.5 where a voter split a 3rd choice, Kasey 2026-12-03); HOF 1 = a yes vote, 0 = the inductee's blurb row (Drive only; "no" votes were never recorded); BAKER/CUTLER/ROOKIE 1 |
| `blurb` | text, nullable | |

Winners, point totals and Hall of Fame induction thresholds are derived in Phase 3 from rules Kasey confirms
(PLAN.md open questions); they are not stored.

## images (exists since Phase 0)

`data/images.csv`, written by `ingest/images.py`.

| Column | Type | Notes |
|---|---|---|
| `entity_type` | `team` \| `player` \| `ui` | |
| `entity_id` | text | `franchise_id`; `player_id` (re-keyed in 2b); UI role (`placeholder`, `loader`, `failed-loader`, `banner`) |
| `path` | text | relative to `site/`, e.g. `assets/img/players/aaron-rodgers.png` |
| `source_drive_id` | text, nullable | null when the entity had no image URL (placeholder used) |

---

## Site JSON (`dist/data/`, Phase 3a)

Written by `make build` (`build/build.py`): master CSVs → SQLite (`build/out/lob.sqlite`, an artifact) → JSON. `dist/`
is `site/` plus `data/`, rebuilt from scratch each time and never committed. In `dist/`, every local CSS/JS reference (in pages and in module `import`s) gets `?v=<hash of all site CSS/JS>` so a deploy never pairs a new page with a cached old stylesheet or module (GitHub Pages caches files for 10 minutes). Every file is one line of JSON with sorted
keys, and lists are in a fixed order, so two builds of the same data are byte-identical. Column names follow the master
tables. Missing values are `null`, and whole numbers are ints (`5`, not `5.0`).

A **player ref** is `{player_id, name, position}`; a **starter** is `{slot, points, player}` (`player` null for an
empty slot), listed in slot order QB, RB, WR, WRTE, TE, FLEX1, FLEX2, DST, K. A **start row** is
`{kind, season, week, type_code, game_id, side, team, opponent, home, slot, player_id, points}`:
- `kind` is `reg` or `post`.
- `type_code` is null for regular-season starts.
- `team`/`opponent` are franchise ids, or exhibition ids for the Pro Bowl and Futures Game.
- `home` is 0/1.

Postseason rows include the Pro Bowl (type 0) and Futures Game (type 8). Pages must exclude them from totals (decisions §3).

| File | Shape | Replaces (CodePen, audit §6) |
|---|---|---|
| `index.json` | `{seasons[], current_season, playoff_seasons[] (seasons with playoff games), transaction_seasons[] (seasons with ledger rows), franchises[] (franchises row + logo), slots[], playoff_types{code: name}, images{ui role: path}}` | Team/Season/Image index sheets |
| `seasons/{year}.json` | seasons row + `{divisions{a,b}, teams[] {franchise_id, team_name, division, owner_ids[]}, weeks_played[], complete, standings[], schedule[]}`. `standings[]`: `{franchise_id, wins, losses, pf, pa, pf_raw, pa_raw, div_wins, div_losses, home_wins, home_losses, away_wins, away_losses}`, where `pf`/`pa` are finals (with home bonus) and `pf_raw`/`pa_raw` are starter sums (the legacy `pointsfor`); division record null in 2011 (no divisions); each row also has `division_rank` and `seed`, and the list is ordered by seed. `seeding`: `{source (recorded \| computed), computed_matches, tiebreakers[] (which step split each tie), error}`. Seeds are the recorded playoff seeds when the season has playoffs, otherwise computed with the Constitution tiebreaker (`build/standings.py`). `champion`: franchise id or null. `schedule[]`: `{game_id, week, away_franchise, home_franchise, home_bonus, away_final, home_final, away_raw, home_raw, winner}` | season Standings tab (key/value), Boxscore Finals (queries.html; the Game Finder reads `schedule[]` for every season) |
| `boxscores/{year}-{week:02}.json` | `{season, week, games[] {game_id, winner, away{franchise_id, final, raw, starters[]}, home{… , bonus}}}` | boxscores.html (Entries + Finals) |
| `playoffs/{year}.json` | `{season, games[] {game_id, week, type_code, type, exhibition, away{side, seed, final, raw, starters[]}, home{…, hfa}}, matchups[] {type_code, type, weeks[], game_ids[], away, home, away_seed, home_seed, away_total, home_total, winner, decided_by}}`. A two-week game is one matchup (totals summed), and ties go to the home team; exhibition ties have no winner (`build/derived.py`) | playoffboxscores.html |
| `players/index.json` | `[{player_id, name, position, espn_id, image, first_season, last_season, totals{reg, post, championship}}]` (each a **stat row** `{points, starts, avg, rank, pos_rank}` or null) | Player_Index |
| `player_stats/{reg,post,championship}.json` | `[{player_id, name, position, all, seasons{year: stat row}, franchises{code: stat row}}]` by all-time rank: the Player_Index Scoring / Playoff Scoring / Championship Scoring tabs (`build/players.py`) | Player_Index scoring tabs (playertable.html) |
| `players/{id}.json` | index card + `{aliases[], award_votes[] {season, award, vote_value, blurb}, awards[] {season, award} (badges: MVP, Draft Dud, Jay Cutler Award, Rookie of the Year, Hall of Fame, Champion (started for the champion in the Becker Bowl or its 2019+ semifinal), Pro Bowl), bests{high, low, first} {points, season, week, team, opponent, home, game_id} (regular season), record{wins, losses} (his team's results in his regular-season starts), stats{scope: {all, seasons, franchises}}, starts[]}` (start rows without `player_id`, plus `won`: 1/0 for his team's result, a two-week playoff game decided on the total; null for an exhibition tie) | player file + Stats tab (playerprofile.html) |
| `teams/{code}.json` | franchises row + `{logo, totals (see owners; plus `budget`: the legacy cash balance, + cash received - cash paid over every transaction), players[] {player_id, name, position, all, seasons{year: stat row}} (regular season with this franchise, ranked among its players: the legacy team Scoring tab), seasons[] {season, team_name, division, wins, losses, pf, pa, pf_raw, pa_raw}, owners[] (tenure), playoff_games[] {game_id, season, week, type_code}}` | team file (teamprofile.html) |
| `owners.json` | `[{owner_id, name, tenure[] {franchise_id, start_season, start_week, end_season, end_week}, totals}]`. `totals` (also on teams): `{wins, losses, pf, pa, pf_raw, pa_raw, playoff_appearances, playoff_wins, playoff_losses, championships[], division_titles[], owner_of_the_year[] (owners only)}`, regular season unless named. Owners are credited with the games in their tenure weeks; co-owners each get the game (`build/aggregates.py`) | Owners_Index, team/owner Stats tabs |
| `awards.json` | `[{season, award, nominees[] {nominee, player_id, owner_id, total, votes}, winners[] (nominee names), threshold (HOF only), votes[] (award_votes rows)}]` by season, award | Awards sheet |
| `overview/{year}.json` | `{season, top_scorers[{player_id, team, points, starts, avg, rank}] (regular-season points per player-team pair, as the legacy list; rank ≤ 20, ties share a rank), players{player_id: {name, position, points, starts, avg, rank, pos_rank, teams[]}}}` (top scorers' players + every player nominee for MVP, Baker, Cutler, Rookie; season line from `player_stats/reg.json`, `teams` = franchises he started for that season, in order of first start) | Overview |
| `transactions/{year}.json` | `{season, transactions[], teams[{franchise_id, team_name}], budgets{code: {start, end}}, points{code: {player_id: pts}}}` (transactions rows with `party_*_players` / `party_*_picks` as lists; `start` = the budget after that year's January 1 rows (legacy Draft Log "Starting Cash"), `end` = after all of that year's rows; `points` = regular-season points each player named in the year's rows scored for that team that season) | Transactions sheet (Draft Log) |
| `starts/{year}.json` | `[start row]`: regular season first, then postseason; by week, game, side, slot | Boxscore Entries (playerQueries.html; the Player Finder loads every season's file) |
| `pages/home.json` | `{title, html}`: `content/home.md` as HTML (`build/content.py`: a small Markdown subset, escaped first) | the old site's Home text |
| `feed.json` | `{personas{id: {name, handle, avatar, bio}} (`content/feed/personas.yml`), posts[] (newest 200, newest first), months[] (`YYYY-MM`, newest first), total, updated}`. A post: `{id, time (UTC, `YYYY-MM-DDTHH:MM:SSZ`), persona, text, link (https or a site page, or null), via (source name or null), kind, tags? [{text, href}]}`; `tags` (optional): `@Handle` → `player.html?player=<id>`, `#Team` → `team.html?team=<code>`, each text found in `text` (feed.html makes them links) (`build/feed.py`, from the bot's `feed` branch; posts that fail its checks are dropped) | new: the LOB Feed (feed.html) |
| `feed/{YYYY-MM}.json` | `{month, posts[]}`: every post of that month | feed.html "Older posts" |

Scopes (`build/players.py`): `reg` is the regular season. `post` is real playoff games (types 1, 2, 3, 5, 6, 7; the Pro Bowl and Futures Game never count, decisions §3). `championship` is the championship run: the two Becker Bowl teams' winners-bracket starts (final plus 2019+ semifinals). Ranks: equal points share a rank and the next rank skips (legacy `rankPlayers`); `avg` is rounded to 2 decimals.

`feed.xml` (RSS 2.0, the newest 50 posts) is written at the root of `dist/`, next to `feed.html`, not under `data/`.

## Corrections file (`data/corrections.yaml`)

Not a table: a YAML list of entries, each with a `type`, a `reason` and a `source` (CLAUDE.md). Data-fix entries state
the value they expect (`from`); the importer refuses to run if the imported value differs, and logs every change
(`ingest/corrections.py`). Quote any string containing ` #` (YAML treats it as a comment).

| `type` | Fields | Applied by |
|---|---|---|
| `game_final` | `table` (`games`/`playoff_games`), `game_id`, `side`, `from`, `to` | importers |
| `playoff_swap_sides` | `game_id` (swaps sides, seeds, finals and the game's starts; refused if HFA was applied) | importers |
| `playoff_seed` | `game_id`, `side`, `from`, `to` | importers |
| `start_points` | `table` (`starts`/`playoff_starts`), `source_ref` (raw entry ID, e.g. `bs3065`), `from`, `to` | importers |
| `start_player` | same as `start_points`, but `from`/`to` are `player_id`s (who made the start) | importers |
| `start_game` | same as `start_points`, but `from`/`to` are `game_id`s (a start filed under the wrong game; side and slot stay) | importers |
| `award_votes_drop` | `season`, `award`, `nominee`, `count` (votes recorded in error are removed; `count` is how many rows are expected) | importers |
| `franchise_field` | `franchise_id`, `field` (`location`/`stadium`), `from`, `to` (a franchise's current home when Team_Index is out of date) | importers |
| `position_exception` | `player_id`, `season`, `position` | validation (L10) |

Example of the validation-only type:

```yaml
- type: position_exception
  player_id: taysom-hill
  season: 2021
  position: QB          # the position he is allowed to start at that season, in addition to players.position
  reason: Started at QB in 2021 week 14
  source: Drive DATA_Boxscore Entries
```

---

## ESPN lineup slots (`ingest/espn.py`)

From `mSettings.rosterSettings.lineupSlotCounts` (2025, 2026) and the league lineup (decisions §3):

| ESPN `lineupSlotId` | Count | Our `slot` |
|---:|---:|---|
| 0 | 1 | `QB` |
| 2 | 1 | `RB` |
| 4 | 1 | `WR` |
| 5 | 1 | `WRTE` (WR/TE) |
| 6 | 1 | `TE` |
| 23 | 2 | `FLEX1`, `FLEX2` (ESPN's entry order) |
| 16 | 1 | `DST` |
| 17 | 1 | `K` |
| 20 | 7 | bench (not a start) |
| 21 | 1 | IR (not a start) |

Any other slot id, or a side without exactly these 9 starters, fails the import loudly.

---

## Known issues file (`data/known_issues.yaml`)

Also not a table. Lists validation errors that are known and waiting for a fix (Kasey, 2026-12-02). Validation reports
a listed error as a warning instead of failing; an entry that no longer matches any error fails (K1), so it is removed
in the same PR that fixes the data. Must be empty by the end of Phase 2e.

```yaml
- rule: R2                       # rule ID from ingest/validate.py
  match: "regular game 274 ("    # substring of the error message
  reason: "Finals typo: 108 vs Entries/Workbook 126. Fix in 2e."
```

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

## Answers to schema questions (Kasey, 2026-12-02)

| # | Question | Answer |
|---|---|---|
| Q1 | Regular-season home bonus by season | Varied per season; store per-season values (`seasons.home_bonus`). |
| Q2 | CC ownership 2017–2019 overlap | Co-owners; overlapping stints allowed. |
| Q3 | Playoff weeks | 2011–2018 two-week games; earlier row = first week (14 in 2011, 15 in 2012–18), later = second (15 / 16). |
| Q4 | 2020 Wild Card HFA 47 | Valid under the old rule; the formula was changed afterwards. Formula validated from 2021. |
| Q5 | Futures Game code | `8`; week 18; not every season (2024 so far). |
| Q6 | Pro Bowl / Futures starts in totals | Pro Bowl: excluded from player point totals, counts as a postseason award. Futures Game: counts toward neither totals nor awards. |
| Q7 | WR/TE slot | Second receiver slot is WR/TE → slot `WRTE` for all seasons. |
| Q8 | Player_Index `Status` / `Ranked` | Apps Script processing flags; dropped. |
| Q9 | Transactions week −1 | −1 = January 1 annual budget rollover; earlier years rolled the budget over at the start of the season after the draft (week 0 Bank rows). Matches the data. |

## Findings for Phase 2a (not schema questions)

- Regular-season finals that don't equal starts + `home_bonus`: games 171, 274, 491, 612, 613, 615. Games 612/613/615
  are the 2024 corrections in decisions §6; 171, 274 and 491 are new and will appear in the 2a reconciliation report.
- Drive Entries record a per-start position that differs from Player_Index for 4 players: Taysom Hill (QB in 2021),
  Terrelle Pryor Sr. (QB in 2013), Antonio Gibson (WR once in 2022, FLEX), Calvin Ridley (RB once in 2024, FLEX,
  entry `bs11599`: a typo in the Drive entry's position field, which isn't stored; checked in 2e, no fix needed). Hill and Pryor need
  `position_exception` entries; the FLEX ones are eligible anyway.
- Playoff finals that don't equal starts (+ HFA for home): games 62 (2020 Championship, home off by 1) and 73 (2021
  Fifth place, away off by 3).
