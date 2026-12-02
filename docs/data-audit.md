# League of Brothers — Data Audit & Current Architecture
 
*Compiled 2026-12-02. Captures everything found while probing the weekly scoring workbook, the Google Drive data folder, the ESPN league JSON, and the CodePen front-end files. Purpose: reference for re-engineering the workflow away from Google.*
 
---
 
## 1. Data sources at a glance
 
| Source | Coverage | Access | Notes |
|---|---|---|---|
| `Weekly Scoring All Seasons.xlsx` (project file) | 2011–2026 (2026 through Wk 11) | Read OK | One tab per year; hand-maintained by a league member |
| Google Drive folder `1vazVZJax-XDqVQ1l8-c7LNsUp6EHOQGB` | 2011–**2024 only** | Via Google Drive connector (read; connector cannot edit these files) | Written by Apps Script forms; read by CodePen pages via gviz |
| `data/raw/espn/2026/season.json` (ESPN; originally pulled as `leaguedata.json`) | **2026 only** (Wks 1–11 final, Wk 12 in progress) | Read OK | Lists previous seasons 2011–2025 by ID only, no data |
| CodePen pages (project docs `*.html`) | n/a | Read OK | 14 files, read-only consumers of the Sheets |
 
**Gap:** 2025 exists only in the weekly workbook. 2026 exists in the workbook and ESPN. Drive stops at 2024 (last update ~Sep 2025).
 
---
 
## 2. Weekly Scoring workbook — structure & findings
 
### Layout
- One sheet per season (`2011` … `2026`).
- Team blocks laid out two-across (left block cols A–R, right block cols T–AK; 2011 is shifted one column and has 13 weeks).
- Block header cell: `TEAM: <name>`; row 2 `Pos/Week 1..14`, `TOTAL POINTS ACTIVE`.
- Sections: QUARTERBACK, RUNNING BACK, WIDE RECEIVER, TIGHT END, DEF/SP, KICKER. Each player row has weekly *active (started)* points; column Q/AJ = player season total (`=SUM(B:P)`); each section ends in a `Total` row (`=SUM(Q…)`) plus a position rank.
- Weeks 1–14 = regular season only. Playoffs, Pro Bowl, Futures Game, MVP voting, budgets, trades, rookie draft order, tiebreaker rules live in side panels (cols AM+ and below row ~230) — free-form, not tabular.
- Player names are abbreviated (`J. Hurts`, `Ju. Jones`, `D.Hopkins`) → **collisions**: e.g. `A. Brown` merges Antonio Brown and A.J. Brown.
### Season team counts
- 2011: 4 teams · 2012–2018: 6 teams · 2019+: 8 teams.
### Franchise lineage (inferred from block position; confirmed by Drive data and Owners_Index)
| Current franchise | Earlier names |
|---|---|
| USA Brother Beaters (BB) | Contenders (2012), Bench Warmers (2013), Highland KS Josh Beaters (2014), Highland KS Becker Beaters (2015), Holton KS Becker Beaters (2016–17), USA Becker Beaters (2018–23) |
| Aaron's 499 | Team Immortals (2011–12) |
| Ninja Hippos (NH) | I Will Win (2011–12) |
| MacTowne Barn Raisers (BR) | Humacao Flying Iguanas (2019), Lanco Barn Raisers (2020–22) |
| Raging Marshalls (RM), Christian Coalition (CC), Dirt Burrow Armadillos (Arms), Lodge Moose (LM) | unchanged |
 
### Formula / data errors found in the workbook
Recomputed every team-season from player rows and compared to the sheet's section `Total` cells:
 
| Season | Team | Sheet total | Player-row sum | Cause |
|---|---|---|---|---|
| 2011 | Christian Coalition | 1,280 | 1,395 | Kicker section missing its `Total` label (115 pts not counted) |
| 2011 | Team Immortals | 1,376 | 1,306 | DEF formula `=SUM(AH38:AH46)` includes the TE Total row (double-count of 70) |
| 2012 | I Will Win | 1,380 | 1,385 | Section SUM range misses a row |
| 2012 | Dirt Burrow Armadillos | 1,334 | 1,347 | Section SUM range misses a row |
| 2015 | Ninja Hippos | 1,383 | 1,405 | e.g. kicker `=SUM(Q176:Q177)` too short |
| 2017 | Ninja Hippos | 1,409 | 1,407 | Range mismatch |
| 2020 | Lanco Barn Raisers | 1,460 | 1,498 | Range mismatch |
| 2026 | Dirt Burrow Armadillos | 1,099 | 1,167 | RB `=SUM(Q187:Q189)` omits J. Warren (68) |
 
Lesson: hand-maintained SUM ranges are the main source of error.
 
---
 
## 3. All-time scoring results
 
### Franchise totals, 2011–2025 (weekly workbook, recomputed from player rows)
| # | Franchise | Total | Seasons | Avg/season | Best season |
|---|---|---|---|---|---|
| 1 | Christian Coalition | 21,851 | 15 | 1,456.7 | 1,660 (2020) |
| 2 | Raging Marshalls | 21,356 | 15 | 1,423.7 | 1,699 (2018) |
| 3 | Aaron's 499 | 21,159 | 15 | 1,410.6 | 1,596 (2022) |
| 4 | Ninja Hippos | 20,804 | 15 | 1,386.9 | 1,542 (2018) |
| 5 | Dirt Burrow Armadillos | 19,119 | 14 | 1,365.6 | 1,496 (2018) |
| 6 | USA Brother Beaters | 19,096 | 14 | 1,364.0 | 1,643 (2018) |
| 7 | Lodge Moose | 9,593 | 7 | 1,370.4 | 1,504 (2020) |
| 8 | MacTowne Barn Raisers | 9,282 | 7 | 1,326.0 | 1,498 (2020) |
 
2026 through Wk 11: BB 1,249 · NH 1,226 · Arms 1,167 · CC 1,128 · 499 1,126 · BR 1,106 · LM 1,001 · RM 951.
 
### Drive data, 2011–2024 (DATA_Boxscore)
| # | Team | Player points (Entries) | Final scores incl. home-field | Games |
|---|---|---|---|---|
| 1 | Christian Coalition | 20,343 | 20,637 | 195 |
| 2 | Raging Marshalls | 19,879 | 20,175 | 195 |
| 3 | Aaron's 499 | 19,701 | 19,977 | 195 |
| 4 | Ninja Hippos | 19,300 | 19,599 | 195 |
| 5 | USA Brother Beaters | 17,760 | 18,048 | 182 |
| 6 | Dirt Burrow Armadillos | 17,744 | 18,035 | 182 |
| 7 | Lodge Moose | 8,225 | 8,344 | 84 |
| 8 | MacTowne Barn Raisers | 8,075 | 8,194 | 84 |
 
**Cross-check workbook vs Drive (2011–2024):** every franchise within ±16 pts. Per-season diffs ≤16 (largest: NH 2011 +16, 499 2015 −12, Arms 2015 −10). Christian Coalition is the all-time leader in both.
 
### Individual all-time leaders
- **Drive (2011–2024, full names, matches Player_Index "Scoring" tab):** 1 Aaron Rodgers 2,199 (107 starts) · 2 Patrick Mahomes 1,785 · 3 Tom Brady 1,726 · 4 Drew Brees 1,489 · 5 Josh Allen 1,467 · 6 Justin Tucker 1,376–1,378 · 7 Lamar Jackson 1,340 · 8 Derrick Henry 1,262 · 9 Russell Wilson 1,219 · 10 Travis Kelce 1,207.
- **Workbook incl. 2025–26:** Mahomes 2,239 edges Rodgers 2,232 (Mahomes +262 in 2025, +192 in 2026). Josh Allen 1,994.
- So: leader is **Rodgers through 2024**, **Mahomes as of 2026**.
---
 
## 4. Google Drive folder inventory
 
Root `1vazVZJax-XDqVQ1l8-c7LNsUp6EHOQGB` → subfolders:
- **Indexes** (`1C68XxH2_sOeOQvLua7dtGSDAGSf-OHk4`)
  - `DATA_Boxscore` `1i8cIG7hqDObRI22nu-6brba-uN7gntTtcwqS3_zu6io` — tab **Entries** (gid 0): Game ID, Week, Year, Away Team, Home Team, Position (`awayqb`, `homeflex2`…), Player Name, Points, Player Position, ID (`bs1`…). Tab **Finals** (gid `1736505371`): ID, Week, Year, Away/Home Team, Away/Home Team Score (scores include home-field bonus). 2011–2024, weeks 1–14 (2011: 13).
  - `DATA_Boxscore_Playoffs` `1Kg8lIOO26g6onbiObGNFudKLWzmNYUtiEYQ72rw1yts` — finals gid `1021485839`; Type codes: 1 Championship, 2 Wild Card, 3 Third, 5 Fifth, 6 Consolation semi, 7 Seventh, 0 Pro Bowl; seeds; HFA.
  - `DATA_Player_Index` `1Ymgh8zdDIAStSANGvh2FEH2wQAcMZmVK704BFZUSOp4` — tab Index (Name, Position, per-player file ID, Scoring GID, Stats GID, Headshot, Status, Ranked); tabs Scoring (gid `2139404852`), Playoff Scoring (`164596`), Championship Scoring (`433464752`) with all-time and per-team (`<CODE> Points/Starts/Avg/Rank/PosRank`) columns.
  - `DATA_Team_Index` `1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY` — Name, Location, Stadium Name, Abbreviation, ID, Scoring GID, Stats GID, Short Code, Logo.
  - `DATA_Season_Index` `1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4` — Year, ID, Standings GID, Num Weeks, HFA.
  - `DATA_Owners_Index` `10cqIJpoWFq-5iu2k4rvHdmuyX7uCIZgMXiccoc5PYWc` — name, logo, id, current team, **ownership history** (e.g. `CC:w3s2017,w7s2019|BR:w8s2019,w14s2019`).
  - `DATA_Awards` `19fWiArFs7jgH3d6XadUBgEJ3GZTNogVnDwu1Sy-DMNA` — vote rows (award, year, name, vote value, blurb). Awards: MVP, Owner of the Year, Baker Mayfield Award, Jay Cutler Award, Hall of Fame.
  - `DATA_Transactions` `19heyNbqTXKXR7pYh8mB0PShnIcjp9AFRRXOR2ppRmaY` — draft/keeper/rookie/trade/bank ledger (party a/b, players, picks, cash, week, year).
  - `DATA_Gridiron Report` `1Ldgz_WXWibYWZcj_OTavSHLCgPhDc38o1y_8bEdRtdk`.
- **Seasons** — `DATA_2011` … `DATA_2024`: gid 0 = player scoring for that year (keyed by Player Name, per-team columns); Standings tab = key/value (`rank1team`, `team<CODE>wins`, `diva`/`divb` as `|`-lists, `numgames`, `numteams`, `hfa`, `points`…).
- **Teams** — `DATA_Beaters`, `DATA_Hippos`, `DATA_499`, `DATA_Coalition`, `DATA_Marshalls`, `DATA_Arms`, `DATA_Moose`, `DATA_Raisers`: player table with `<year> Points…` columns + key/value Stats tab.
- **Owners** — `Data_Mr. Beaters`, `Data_Mr. Hippos`, … `Data_Annie Getchagun`, `Data_Mr. Iguanas`: key/value only — pointsagainst, wins, losses, pointsfor, awards. **No ownershiphistory row** (it lives only in Owners_Index).
- **Players** — one small file per player (`DATA_<Player Name>`): gid 0 = rows Alltime/2011/… with Points/Starts/Avg/Rank/PosRank and per-team columns; Stats GID tab = key/value (position, headshot, teams, awards, hiscore/hiweek/hiyear/hiawayteam…, loscore…, firstscore…, wins, losses, rank, posrank).
Owners (from Owners_Index): Mr. Marshalls (RM, 2011–), Mr. Hippos (NH, 2011–), Mr. Coalition (CC, 2011–), Mr. 499 (2011–), Mr. Beaters (BB, 2012–), Mr. Armadillos (Arms, 2012–), Mr. Moose (LM, 2019–), Mr. Raisers (BR, 2020–), Mr. Iguanas (BR 2019 wk1–7), Annie Getchagun (CC 2017 wk3–2019 wk7; BR 2019 wk8–14).
 
---
 
## 5. ESPN `data/raw/espn/2026/season.json`

*(Pulled in chat as `leaguedata.json`; stored in the repo as `season.json`. The 2025 pull is `data/raw/espn/2025/season.json`.)*
 
- League "League of Brothers", seasonId 2026, scoring H2H_POINTS, **homeTeamBonus 2**, 16 scoring periods (playoffs 15–16), 2 divisions.
- Team IDs: 1 = Aaron's 499 (`499`), 2 = Christian Coalition (`CC`), 3 = The Ninja Hippos (`NH`), 4 = Raging Marshalls (`RM`), 6 = Dirt Burrow Armadillos (`Arms`), 7 = USA Brother Beaters (`BEAT`), 9 = The Lodge Moose (`MOOs`), 11 = MacTowne Barn Raisers (`BR `). Note naming quirks: double space in "Aaron's  499", "The" prefixes, trailing space in `BR `.
- `schedule[].away/home.pointsByScoringPeriod` = raw lineup points; `totalPoints` = raw + home bonus. `record.overall.pointsFor` includes bonus (88 bonus pts league-wide through Wk 11).
- Rosters: current roster entries with season `appliedStatTotal` and per-player stat splits; **no historical lineups, no dropped/traded players, no transactions** in this pull.
### 2026 reconciliation (Wks 1–11, raw points, ESPN vs workbook)
- 6 of 8 teams match every week.
- **Armadillos Wk 4:** ESPN 115 vs sheet 121 (sheet +6).
- **Ninja Hippos Wk 5:** ESPN 104 vs sheet 103 (sheet −1).
- Separately, the workbook's own Armadillos total cell is wrong (RB SUM range, see §2).
---
 
## 6. CodePen front end — how it works
 
All pages are read-only browser scripts (likely embedded in Google Sites; tab links append `/<year>`). Data flow:
 
```
Apps Script forms ──writes──▶ Google Sheets (public)
                                    │ gviz query API
                                    ▼
             CodePen pages (fetch → parse → build HTML tables)
```
 
### Core helper (copied into every file, 4 variants)
- `googleJsonToObj(query, id, gid, [kvp], headers, label)` → GET `https://docs.google.com/spreadsheets/d/{id}/gviz/tq?tqx=out:json&gid={gid}&tq={query}&headers={n}`, strip wrapper with `slice(47,-2)`, return object keyed by a column (default A).
- `googleJsonToObjStats(query, id, gid)` → two-column key/value tab → `{key: value}`.
### Page map
| File | What it does | Sheets used |
|---|---|---|
| Overview.html | Season summary: title game (or last week), MVP / Owner of the Year / Baker Mayfield / Jay Cutler winners, team budgets (if no awards), top-20 scorers, standings | Team, Player, Season index; season file; Boxscore Finals; Playoffs; Awards; Transactions; Owners |
| standings.html | Division + full standings for a year | Season index → season Standings tab |
| boxscores.html | Weekly scoreboard + box score | Boxscore Entries/Finals, Season index (HFA, Num Weeks) |
| playoffboxscores.html | Playoff scoreboard, two-week aggregates, bracket | Boxscore_Playoffs |
| playertable.html | Sortable/paged all-time player table (regular / post / championship via `headline`) | Player_Index scoring tabs |
| playerprofile.html | Player card, awards badges, personal bests, career table (default "Aaron Rodgers", selector) | Player_Index → player file + Stats tab |
| teamprofile.html | Team card, owner, awards, budget, player table (hard-coded "USA Brother Beaters", no selector) | Team_Index → team file; Owners; Transactions |
| mvp.html | MVP winners by year + per-year vote breakdown (1st place = 5 pts) | Awards; Player files |
| owneroftheyear.html | Owner of the Year winners + vote detail | Awards; Owners; season Standings |
| halloffame.html | HoF carousel by class; threshold 4 votes (<2020) / 6 (2020+); default 2016 | Awards; Player files |
| Draft Log.html | Auction/keeper/rookie picks (keepers bold, rookies italic) + trade log + starting cash; years ≥2013 | Transactions; season file; Team/Player index |
| queries.html | Game finder (team vs team, week, year, margin, scores); extra filters passed after `!` and applied client-side | Boxscore Finals |
| playerQueries.html | Start finder (player/position, points threshold, week, year, team, home/away) | Boxscore Entries + Finals |
| googleJsonToObj.html | Test harness for the helper | any |
 
---
 
## 7. Bugs & fragility in the front end (verified)
 
1. **Owner of the Year page and Overview OotY panel likely broken.** They read `stats.ownershiphistory` from each owner's own sheet, but that field only exists in DATA_Owners_Index col E → `undefined.split()` throws.
2. **`parseOwnershipHistory` mis-handles middle years.** Closed ranges only match when `year == endYear` (`!(endYear - year)`); e.g. `CC:w3s2017,w7s2019` returns undefined for 2018. Also uses undeclared globals `startYear`/`endYear`. Week parts are ignored.
3. **Team profile owner awards silently disappear.** `getOwnerAwards` reads owner-sheet rows by index (row 3 = history, row 4 = awards) but current layout is pointsagainst/wins/losses/pointsfor/awards. Also `awards = awards=="" ? award : " | " + award` overwrites instead of appending.
4. **Falsy zero.** `row.c[i].v ? v : f` treats 0 as missing → 0-point starts/0 values fall back to formatted text or vanish.
5. **Playoff bracket display.** In the "wild cards, no consolation" branch, the home team row prints `awayScore`. Third/fifth/seventh-place tiebreaks compare `champGames[0]` seeds instead of that game's seeds.
6. **Missing `break`** after `awayflex2`/`homeflex2` in boxscores and playoffboxscores switches (falls into DST; harmless only because DST rows follow FLEX2).
7. **Hard-coded entry points:** teamprofile "USA Brother Beaters", playerprofile "Aaron Rodgers", halloffame 2016 (presumably one embed copy per page/team).
8. **N+1 sequential fetches:** MVP/HoF fetch 1–2 sheets per player; teamprofile fetches every owner sheet → slow loads.
9. **Duplicated, drifting helpers:** four signatures of `googleJsonToObj`; playertable.html defines it twice (second wins via hoisting). `slice(47,-2)` depends on Google's response wrapper.
10. Minor: Overview `insertTopScorers` has a redundant condition (`i > 20 || (i > 20 && …)`); Becker Bowl numeral = `year - 2010`.
---
 
## 8. Implications / recommendations for the rebuild
 
- **Only the data layer is Google-specific.** Rendering code consumes plain objects (`teams[name]`, `players[name]`, standings key/value, Entries/Finals rows). Feeding static JSON with the same shapes lets most page code survive.
- **Derived stats must move.** Ranks, PosRank, personal bests (hi/lo/first), standings key/values, team/season aggregates are currently produced by Sheets formulas/Apps Script. Replace with a build script: one canonical dataset → generated JSON.
- **Canonical dataset suggestion:** starts (one row per player-start, with stable player ID, full name, position, slot, team, opponent, week, year, points), games (finals incl. HFA), playoff games, transactions, award votes, franchise/owner history (with week-level tenure). DATA_Boxscore Entries already matches the "starts" shape.
- **Backfill plan:** Drive (2011–2024) + weekly workbook (2025) + ESPN (2026→). Workbook names are abbreviated; map to full names/IDs before merging.
- **ESPN as source going forward:** need per-week pulls (or a season pull including weekly lineups/boxscores and transactions) to replace manual entry. Current JSON has team scores only, not historical lineups.
- Fix data bugs at the source (owner history in one place, week-aware tenure parsing, zero handling).
 