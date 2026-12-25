# League of Brothers — Rebuild Plan & Decisions
 
*Started 2026-12-02. This is the working plan for moving leagueofbrothers.com off Google Sheets/Apps Script/CodePen. See `claude/LOB-data-audit-and-architecture.md` for the data audit this builds on. Update this doc as decisions change.*
 
---
 
## 1. Decisions (agreed with Kasey)
 
| Topic | Decision |
|---|---|
| Hosting | Static site. GitHub Pages first (public repo, custom domain www.leagueofbrothers.com, the bare name redirecting to it (Kasey, 2026-12-16: the old Google Site's address); set in the repo's Pages settings, steps in `docs/runbook.md`). Build output is a plain `dist/` folder so Cloudflare Pages / Netlify / S3 stay drop-in alternatives. |
| Rendering | **Client-side rendering** (like the CodePen pages). No static site generator; the weekly job only regenerates data files. |
| Build scripts | **Python**, maintained by Claude. (openpyxl for the workbook, sqlite3 stdlib.) |
| Master data | **CSV files in the repo** (diffable, reviewable). SQLite is built from the CSVs in CI and is a build artifact, not the source of truth. |
| Browser data | Pre-built JSON per page/entity (season, team, player, all-time, starts) in shapes close to what the CodePen renderers already consume. No sql.js in the browser for now. |
| ESPN access | Private league → `espn_s2` and `SWID` cookies stored as **GitHub Actions secrets**. League ID **959021**. Base URL `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/` (unofficial API; it has moved before). |
| Ingest | (a) Scheduled Action pulls ESPN weekly during the season. (b) Fallback: drop an ESPN JSON or the weekly workbook into `inbox/` via GitHub web upload. Both run parse → normalize → validate → open a PR with a diff summary and warnings; merging deploys. |
| Player headshots | Drive images via `data/raw/images/manifest.csv` first. Players with none use ESPN's public headshot CDN (`a.espncdn.com`, by `players.espn_id`), hotlinked from the browser and never copied into the repo (Kasey, 2026-12-04); if ESPN has none either, the LOB placeholder. |
| Manual data (awards votes, trades, keepers) | GitHub Issue forms → Action appends CSV rows (or direct CSV edits in the GitHub web editor). Replaces Apps Script forms. |
 
## 2. Source of truth by season
 
| Seasons | Source of truth | Cross-checks |
|---|---|---|
| 2011–2023 | Google Drive DATA_* sheets (export once to CSV) | Workbook weekly sums (audit found per-season diffs ≤16 pts, review as needed) |
| 2024 | Drive sheets, corrected per §6; playoffs from the workbook panels + ESPN weeks 15–16 | ESPN regular-season pull still optional (matchup pairings) |
| 2025 | **Weekly Scoring workbook**, corrected per §6 | ESPN 2025 season pull (Kasey uploaded it in chat on 2026-12-02; the Action will re-pull it into the repo): all 112 regular-season team-weeks and all playoff scores checked |
| 2026+ | **ESPN** | Workbook used only as a secondary check |

**Workbook vs Issue forms vs ESPN** (Kasey, 2026-12-06): when the workbook and an Issue form (Phase 5c) have the same
data, the **workbook wins**. For trades and keepers the order of trust is **workbook → forms → ESPN draft JSON**: a
player the workbook or a Keepers form marks as a keeper or rookie draft pick is one, at that cost; any other drafted
player is what ESPN says (keeper flag, auction price). The transfer portal has no form of its own: it's a Trade (the
winner's rookie pick for the player) plus a keeper at the winning bid.
 
## 3. League rules to encode (confirmed by Kasey)
 
- **Ties: the home team always wins**, regular season and postseason. ESPN setting `matchupTieRule: HOME_TEAM_WINS` (regular season).
- **Postseason: the higher seed is the home team.** #1 is the highest seed, so the side with the lower seed *number* is home.
- **Playoff seeds don't change between weeks**: a team keeps its Wild Card seed in every later playoff game that season.
- Regular-season home-field bonus **varies by season** (Kasey, 2026-12-02): **0** (2011), **5** (2012–13), **3** (2014–23), **2** (2024 on; ESPN `homeTeamBonus: 2`). Stored per season in `seasons.home_bonus`.
- Playoff home-field (Round 1 / Week 15): home team gets **5 + 3 × (difference in regular-season wins), max 17**; the difference is **floored at 0**, so a home team with the same or fewer wins gets 5 (Kasey, 2026-12-02). ESPN stores it as a matchup `adjustment` with reason "Playoff HFA" (2025: RM 9-5 vs CC 8-6 → +8; 499 9-5 vs NH 8-6 → +8). The Week 16 championship had no adjustment in 2025. **This formula applies from 2021**: it was changed after the lopsided 2020 Wild Card (BR @ CC, +47). The pre-2021 formula isn't documented; earlier playoff HFA values are stored as recorded.
- Regular-season standings use **weeks 1–14 only** (2011: 1–13). Playoffs (Wk 15–16), Pro Bowl and Futures Game are stored separately and never feed standings.
- **Fifth and seventh place from 2024** (Kasey, 2026-12-04): the week-15 games between seeds 5 v 6 and 7 v 8 are the
  fifth- and seventh-place games. ESPN also schedules week-16 games among seeds 5–8 (it won't allow the placement games
  in week 15 while the championship is in week 16); those are just for fun and are **not stored**.
- **Rookie draft order** (Kasey, 2026-12-24): reverse order of postseason finish, the winner of each placement game
  picking ahead of its loser (seventh-place game winner #1, loser #2; fifth-place game #3/#4; third-place game
  #5/#6), except the Becker Bowl: the runner-up picks 7th and the champion 8th. (The GR: "Arms smash Raisers for top
  2027 rookie pick"; "the third overall rookie pick for 2026 is at stake" in the 2025 fifth-place game.)
- **2011–2018 playoff games were two-week games.** Drive stores each as two rows; the earlier row is the first week (week 14 in 2011, week 15 in 2012–2018), the later row the second week (week 15 in 2011, week 16 in 2012–2018).
- **Pro Bowl** starts do **not** count toward player point totals, but a Pro Bowl appearance **counts as a postseason award**.
- **Futures Game**: a fun side game in **week 18**; some seasons have one, others don't (2024 so far). Futures Game starts count toward **neither** player point totals **nor** player awards.
- **Budget rollover** (transactions): `week = -1` rows are the **January 1 annual budget rollover**. In earlier years the budget rolled over at the beginning of the season, after the draft (week 0 Bank rows).
- **Starting lineup** (9): QB, RB, WR, **WR/TE**, TE, FLEX, FLEX, D/ST, K. The second receiver slot is a WR/TE slot.
- **Slot eligibility** (Kasey, 2026-12-02): QB→QB · RB→RB · WR→WR · WR/TE→WR or TE · TE→TE · FLEX→RB, WR or TE · D/ST→DST · K→K.
  Players who changed NFL position (e.g. Taysom Hill TE→QB, Terrelle Pryor QB→WR) are handled by a `position_exception`
  entry in `data/corrections.yaml` for that player and season, not by relaxing the rule.
- **League Constitution** (`data/raw/drive/markdown/League of the Brothers Constitution.md`, added by Kasey
  2026-12-04) holds the rules ESPN doesn't. Kasey, 2026-12-23: the members' family names were taken out of the
  preamble and Amendments 9 and 10 (the one edit to `data/raw/`, at Kasey's request; the rules are unchanged). Encoded so far (Phase 3b, `build/standings.py`, `build/derived.py`):
  - **Seeding tiebreaker (Amendment 3, 2019):** record → head-to-head % → division record (same-division ties only) →
    average head-to-head points without home-field points → points scored → points allowed → strength of schedule →
    coin flip. With 3+ teams, the first step that separates them keeps the best group and restarts it at step 1; the
    rest are ranked after, also from step 1. Points are raw (starters only). Steps 7–8 can't be computed and stop
    the build for Kasey's ruling if ever reached (never so far).
  - **Seeding:** division winners are #1/#2, #3 is the better second-place team, #4 is the better of the other second-place
    team and the third-place team in #3's division, and #5–#8 are the rest by the tiebreaker (Amendment 5).
    **Checked:** this reproduces every recorded playoff seed for 2019–2025.
    **Before 2019, ESPN's default tiebreaker** (Kasey, 2026-12-04). It isn't reimplemented: the recorded seeds are
    used, and each division's ranks follow its teams' seed order. That makes 499 the Knuckleheads winner in 2015 and
    2017, which is right (Kasey, 2026-12-04); the legacy team sheets' "Knuckleheads Champion" awards to CC (2015) and
    Arms (2017) are legacy errors.
  - **Standings page order** (Phase 4a): the full table is in seed order and each division table in `division_rank`
    order, which matches the recorded playoff seeds. The legacy Standings tab listed division winners, then
    second-place teams, then third-place teams, without Amendment 5's #4-seed rule (e.g. 2019: RM 6-8 above LM 8-6, who
    was seeded #4), and broke some ties differently. So its order differs in 2015, 2017–2021 and 2023. Every W-L, PF
    and PA is the same. During a season the order is the seeding "if the season ended today".
  - **Champion badge** (Kasey, 2026-12-04): every player who started for the champion in its championship run: the
    Becker Bowl or, from 2019, its semifinal. Transactions aren't allowed during the fantasy playoffs (only lineup
    changes), so a semifinal starter who sat in the final is still a champion (e.g. Josh Allen, CC 2020).
  - **Budgets** (Kasey, 2026-12-04; for the budget reconciliation and the transactions page):
    - Each team gets **$600 on January 1**; right after the deposit, anything over **$750 is forfeited** (a team at
      $200 goes to $750). Before this system, all remaining budget was forfeited after the draft and $600 deposited
      immediately after, so money was available for trades (the week-0 Bank rows in the Drive ledger).
    - Money is spent on keepers, the auction draft, the rookie draft and the sophomore transfer portal, and can be
      traded.
    - **Keeper cost** = the player's full previous-season fantasy total (NFL weeks 1–17, or 1–18 once the schedule
      went to 18 games) ÷ 2, rounded up, **at least $20** (Kasey, 2026-12-04). ESPN's season total is the sum of each
      game's (whole-number) points, so per-game rounding is already in it (checked for 55 players in 2024). ESPN can't hold per-team budgets, so the keeper prices in ESPN's draft are
      adjusted to balance; the ledger uses the formula.
    - **Sophomore transfer portal** (not in the Constitution; the workbook calls it RFA): before the rookie draft, an
      owner who ends the season with the player he took in that year's rookie draft can enter him in the portal. A
      silent auction is held; the winner can trade his highest-value rookie draft pick to the owner for the player, if
      the owner accepts, and the player joins the winner's roster at the winning bid.
    - Odd deposits in the Drive ledger ($601–$603, no 2021 rows) are bookkeeping discrepancies made by the league
      bank at the time; they stay as recorded. (The extra dollars match the $1 rookie picks the Drive ledger charges and the
      workbook doesn't.)
    - **Ledger from 2025** (`ingest/budgets.py`, 2026-12-04): the Drive ledger stops after 2024, so 2025+ is built
      from the workbook (Jan 1 budgets, RFA results, rookie draft results, keeper costs, trade sentences) and the
      saved ESPN drafts (auction prices, who was kept). Where the workbook records an amount, **the workbook wins**:
      it's the bank's record, and today's balances come from it. A Jan 1 deposit is the workbook's Jan 1 budget
      minus the carried balance. Keepers use the workbook's listed cost, else the formula. If a team's balance
      after keepers or after the auction still differs from the workbook, one adjustment row makes it match.
      Every deposit that breaks the $600/$750 rule, every listed cost that differs from the formula, and every
      adjustment is listed in `docs/reconciliation/budgets.md`. Rookie picks cost $0 from 2025: the workbook
      budgets don't charge them. The 2025 transfer portal has no workbook panel (Kasey, 2026-12-04): BB won Marvin
      Harrison Jr. from BR for $21 (BR got BB's #4 rookie pick, RM's), and BB kept Malik Nabers for $28. The rest
      (2025 499 +$2, NH −$1 keepers; CC +$1 2025 auction; LM +$4 2026 auction; A.J. Brown $66 vs the formula's
      $68) stay as workbook adjustments (Kasey, 2026-12-04: OK; the source of the keeper differences is unknown).
  - **Championship player stats** (Kasey, 2026-12-04): the two Becker Bowl teams' starts in the final plus, from 2019,
    their semifinal. The semifinal is counted so a champion's run is two starts, as it was with the two-week finals of
    2011–2018 (which had no semifinal).
  - **Award winners** (Kasey, 2026-12-04):
    - MVP and Owner of the Year go to the highest vote total; a tie means co-winners.
    - Hall of Fame needs 75% yes votes: **4** for 2012–2019 and **6** from 2020. In 2019 the two new teams were on a
      one-year probation and didn't vote, so there were 6 voters and Matt Forte (5) and Jamaal Charles (4) are in.
      This matches every Drive inductee blurb for 2016–2023. The 2025 panel's 5 votes for Stephen Gostkowski
    (inducted 2022) are dropped by an `award_votes_drop` correction until the record keeper fixes the workbook
    (Kasey, 2026-12-04).
    - Draft Dud, Jay Cutler and Rookie of the Year: every nominee with a vote is a winner.
  - **Postseason ties go to the home team** (Kasey, 2026-12-04). Amendments 4–5 call the #1 seed the "lowest" seed,
    so their "higher/lower seed wins" is the same rule: the team that won the tiebreaker, which is the home team.
    2012 fifth place (BB 196 at Arms 196 over two weeks) → Arms.
  - **Amendment 5's two-week consolation matchup** matches 2020–2023 (fifth/seventh place over weeks 15–16). From
    2024 the week-15 games are the placement games (above).
- **Co-owners are allowed**: Christian Coalition was co-owned by Mr. Coalition and Annie Getchagun from 2017 week 3 to 2019 week 7.
## 4. Repo layout (proposed)
 
```
data/            master CSVs: starts, games, playoff_games, transactions,
                 award_votes, players (id, full name, aliases), franchises,
                 owner_tenure (week-level), seasons (hfa, weeks, divisions, rules)
inbox/           drop zone for ESPN JSON / workbook uploads
ingest/          python: espn.py, workbook.py, normalize.py, validate.py
build/           python: load CSV → SQLite views → write dist/data/*.json
site/            HTML/JS/CSS (client-rendered pages)
.github/workflows/  ingest.yml (cron + inbox trigger), deploy.yml (on merge)
```
 
## 5. Validation rules (CI must enforce)
 
1. Recalculate every team-week total from player rows. Never trust total cells in the workbook (hand-set SUM ranges and hand-typed panels caused 9+ errors).
2. Team-week totals must match game scores (raw), and game final = raw + home-field bonus for the home team.
3. Each team plays exactly one regular-season game per week. Regular-season standings come **only** from regular-season games (weeks 1–14).
4. W/L derived from games, never stored by hand, with the tie rule from §3.
5. Each game has exactly 9 starters per side (QB, RB, WR1, WR2, TE, FLEX1, FLEX2, DST, K) and every entry's game ID matches its week/teams.
6. Unknown or ambiguous player names fail the PR with a "needs alias" list.
7. When two sources exist for the same week (ESPN and workbook), any difference is reported in the PR.
## 6. Data corrections (resolved 2026-12-02, apply during backfill)
 
### 2024
- **Remove the Week 15 semifinal (BB 133–NH 108) from regular-season standings.** DATA_2024 → Standings had counted it as a 15th game. Correct: **BB 11-3, 1,504 raw PF; NH 8-6, 1,450 raw PF**; BB vs NH head-to-head 2-1. Other six teams' W-L were already right.
- Week 3 499 @ CC 84–84 is a **CC win** (home team wins ties). Standings already had this right (CC 11-3, 499 8-6).
- Drive Entries row `bs11016` (Justin Tucker, 2 pts, LM home K): Game ID 613 → **612** (Wk 3 BR at LM).
- Wk 4 Raging Marshalls, Blake Grupe: Drive Entries 5 → **7** (matches the workbook and the Drive final 74 = 72 + 2).
- 2024 playoffs are missing from DATA_Boxscore_Playoffs. Backfill from the workbook 2024 panels: semis (1) BB 133–(4) NH 108, (2) CC 153–(3) 499 86; Becker Bowl XIV CC 142–BB 109; Pro Bowl Boneheads 116–Knuckleheads 101; Futures Originalists 132–Expansionists 78. Player-level playoff entries are in the same panels.
- All 112 regular-season team-week scores in Drive match the workbook. Matchup pairings were not independently checked (no ESPN 2024 pull yet).
- **Exhibition lineups from 2024** (Kasey, 2026-12-03): the Pro Bowl panels' slot labels are wrong; the second "RB"
  row is a FLEX and the FLEX WR is the WR/TE slot (checked: true in all four 2024–25 lineups). The Futures Game has
  no D/ST: store it as an empty D/ST slot (blank player, 0 points).
- **Imported in 2e** (`ingest/workbook_playoffs.py`; 2024 playoff game IDs 93–100, 2025's Pro Bowl/Futures 107–108).
  Every panel side adds up to the panel final (semis with the panel's "Homefield" 14, which is the 5 + 3×3 formula).
  The 2024 "Semi-Finals/Becker Bowl Total Scoring" panel has one slip: BB Bills D/ST Wk 16 is 16 there, but 17 in the
  Becker Bowl panel, the panel's own Total column, the 109 final and ESPN; 17 is used, no correction needed
  (`docs/reconciliation/workbook-playoffs.md`).
- **ESPN 2024 weeks 15–16** (Kasey ran the ingest, 2026-12-04; ESPN kept player points and every lineup adds up to
  ESPN's team score): the semifinal and Becker Bowl panels match ESPN exactly (finals, seeds, HFA, every starter's
  points), and those games take ESPN's slots (the panels have no slot labels). The games the panels don't have come
  from ESPN (§3 placement rule): fifth place (5) LM 78 at RM 47, seventh place (7) Arms 76 at BR 95 (week 15); third
  place (3) NH 140 at 499 126 (week 16). The week-16 5–8 games (BR–LM, Arms–RM) aren't stored. New ESPN players: J.J. McCarthy, Ko Kieft
  (both RM, wk 15, 0 points).
- Storage conventions (no league rule involved; tell me if you want them different):
  - Pro Bowl: Boneheads away, Knuckleheads home, seed 1 for the division of the overall #1 playoff seed (how all eight
    Drive Pro Bowls 2015–2023 are stored). Futures Game: Expansionists away (listed first, as away sides are in the
    other panels), Originalists home, no seeds.
  - Fallback only (unused now that ESPN gives the 2024 slots): a panel without slot labels gets slots in panel order:
    the first QB/RB/WR/TE/D/ST/K takes its own slot, the next WR or TE takes WR/TE, other RB/WR/TE take FLEX1, FLEX2.
### 2025
- **Ninja Hippos Wk 10: Emari Demercado 7 → 10** in the workbook (ESPN boxscore). NH Wk 10 raw becomes 108, the game is a **110–110 tie that NH wins at home** over the Arms (matches the Jay Cutler Award writeup). NH season raw total 1,491 (matches the Grand Totals panel).
- Every other 2025 regular-season team-week (111 of 112) matches ESPN exactly. Playoff scores match too: semis RM 144 (136+8)–CC 140, 499 108 (100+8)–NH 87; Becker Bowl XV RM 119–499 107.
- ESPN final 2025 regular-season records: RM 9-5 (seed 1), 499 9-5 (2), NH 8-6 (3), CC 8-6 (4), Arms 7-7, BB 6-8, BR 5-9, LM 4-10.
- **Raging Marshalls Wk 2 kicker: Cam Little, not Jake Bates** (Kasey, 2026-12-03). The workbook labels the K row
  `J. Bates` (10); ESPN shows Cam Little started at K and scored 10, and Bates wasn't on RM's roster that week. Points
  are unchanged; a `start_player` correction (source: ESPN 2025 week-02.json) is added in 2c once 2025 starts exist.
- **Empty lineup slot** (Kasey, 2026-12-03): 2025 Wk 15 Arms started nobody at D/ST (consolation game). Stored as a
  start row with a blank `player_id` and 0 points, so every side still has 9 slots; player stats skip it. Validation
  allows a blank player only with 0 points. Implemented in 2c.
- **Player names from ESPN** (Kasey, 2026-12-03): players.csv gains `espn_id` + `source`; 2025+ newcomers come from
  ESPN. Six players ESPN spells differently are linked to their existing ids and take ESPN's name: Aaron Jones Sr.,
  James Cook III, Kyle Pitts Sr., Matthew Stafford, Hollywood Brown (Marquise Brown), Eddy Pineiro (`ingest/players.py`).
  2026 pull (Kasey, 2026-12-04): Deebo Samuel Sr. and Chig Okonkwo (Chigoziem Okonkwo) linked the same way.
- Workbook labels vs ESPN 2025 Wk 1–14 starts: every label confirmed by name + points, except `Buccanneers` (BB Wk 3,
  misspelling; points match), `Mar. Brown` (= Hollywood Brown), `E. Demercado` (the fix above) and RM `J. Bates` Wk 2
  (above).
- **Award votes 2024–2025** (Kasey, 2026-12-03): from the workbook panels. 2024 MVP half votes (a split 3rd
  choice) are stored as 0.5; the 2025 Kareem Hunt Rookie of the Year is a new award (`ROOKIE`); Jay Cutler nominees are
  stored as written in the panel.
### 2026
- ESPN is the source of truth. The two workbook differences found in the audit (Arms Wk 4 sheet +6, NH Wk 5 sheet −1) resolve to the ESPN values.
- Confirmed in 2d (2026-12-04, weeks 1–12): those are the only differences; at player level Arms Wk 4 Emeka Egbuka
  (workbook 7, ESPN 1) and NH Wk 5 Seahawks D/ST (workbook 16, ESPN 17). Imported from ESPN; nothing to correct.
## 7. ESPN pull reference
 
Open while logged in to ESPN (cookies are sent automatically) and save as JSON:
- Season matchups/standings: `.../seasons/{YEAR}/segments/0/leagues/959021?view=mTeam&view=mMatchupScore&view=mSettings`
- Weekly lineups with player points: `.../seasons/{YEAR}/segments/0/leagues/959021?view=mBoxscore&view=mMatchupScore&scoringPeriodId={WEEK}`. In the response: `schedule[].home|away.rosterForCurrentScoringPeriod.entries[]` → `lineupSlotId` (20 = bench, 21 = IR), `playerPoolEntry.player.fullName`, `playerPoolEntry.appliedStatTotal`.
- Still optional: 2024 regular-season pull (weeks 1–14, to confirm matchup pairings). Weeks 15–16 pulled 2026-12-04.
## 8. Phases
 
1. Schema + repo skeleton.
2. Backfill: Drive 2011–2024 → CSV; workbook 2025; ESPN 2026; player alias table; apply §6 corrections.
3. Build pipeline (CSV → SQLite views → JSON); port standings page end-to-end.
4. Port the rest of the pages, fixing audit §7 front-end bugs.
5. Ingest automation (ESPN cron, inbox upload, validation PRs, Issue forms).
6. Cut over the domain; retire Apps Script.
 