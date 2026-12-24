# League of Brothers rebuild — phased plan for Claude Code

*Lives at `docs/PLAN.md`. Companion docs: `docs/decisions.md` (rules + decisions), `docs/data-audit.md` (source inventory + bugs).*
*Created 2026-12-02. Claude Code updates the status table; Kasey owns everything else in this file.*

## Status

| Phase | Task | Status | Notes |
|---|---|---|---|
| 0 | Raw data landed + manifest | ☑ | `ingest/raw_manifest.py`, `ingest/images.py`; image checkpoint resolved 2026-12-02 |
| 1 | Schema, skeleton, tooling | ☑ | `docs/schema.md` (reviewed), `Makefile`/`tasks.py`, `ingest/validate.py`, CI `check.yml` (required on `main`), CLAUDE.md Commands |
| 2a | Drive 2011–2024 → CSV | ☑ | `python -m ingest.drive`; players built here too (Kasey); 15 known issues for 2e; `docs/reconciliation/drive-vs-workbook.md` |
| 2b | Player identity + alias table | ☑ | `python -m ingest.aliases`: 3,106 of 3,108 labels mapped (2025 confirmed against ESPN starts); the 2 left are 2015 BB `D. Hopkins` (two players, no action). `ingest/players.py`: `players.espn_id`/`source`, 34 ESPN newcomers |
| 2c | 2025 from workbook | ☑ | `ingest/recent_seasons.py` (2025 games/starts/playoffs, only the §6 diffs vs ESPN) + `ingest/workbook_awards.py` (2024–2025 award votes, parser proven on 2023); Pro Bowl/Futures 2025 moved to 2e |
| 2d | ESPN fetcher + 2026 backfill | ☑ | 2026 weeks 1–12 imported from ESPN (`ingest/recent_seasons.py`, finished weeks only); workbook 2026 labels mapped and cross-checked: only the 2 audit diffs, ESPN wins. Re-run ingest for weeks 13+ as the season finishes |
| 2e | Corrections + full validation green | ☑ | `data/known_issues.yaml` empty (bs11016 → game 612 via new `start_game` correction, Grupe 5 → 7); §6 expected-results tests; `ingest/workbook_playoffs.py`: 2024 semis/Becker Bowl + 2024–2025 Pro Bowl/Futures from the workbook panels, 2024 consolation/third place from ESPN weeks 15–16 (panels match ESPN exactly; `docs/reconciliation/workbook-playoffs.md`). Validation: 0 errors, 0 warnings |
| 3a | CSV → SQLite → JSON build | ☑ | `make build` (`build/build.py`): SQLite views for results / standings (unranked) / starts, 1,034 JSON files (7.7 MB) in ~3 s, byte-identical across builds; shapes in `docs/schema.md` "Site JSON"; `tests/test_build.py` |
| 3b | Derived stats + golden tests vs legacy | ☑ | Seeds/division ranks (Constitution tiebreaker from 2019, recorded seeds before), playoff matchups, champions, award winners; player Points/Starts/Avg/Rank/PosRank (reg/post/championship × all/season/franchise), personal bests, badges, team/owner totals. Golden tests vs Player_Index tabs and team/owner/player Stats tabs: every difference is a listed correction or legacy bug (`tests/test_player_stats.py`) |
| 4a | Shared data module + standings page + Pages deploy | ☑ | `site/js/data.js` (fetch-once cache), `site/js/common.js` (header/nav/footer, `?year=` routing, season selector, loading/error), `site/standings.html` (division + full views, phone layout), `.github/workflows/deploy.yml`; `tests/test_site.py`. **Checkpoint:** Kasey enables Pages (Source: GitHub Actions) and reviews the live page |
| 4b | Port remaining pages | ☑ | boxscores ☑ (`site/boxscores.html`; banner under the header) · playoffboxscores ☑ (`site/playoffs.html`: box scores + bracket; shared `site/js/lineup.js`; ESPN headshot fallback) · playertable ☑ (`site/players.html`: reg/post/championship, filters, sort, paging) · playerprofile ☑ (`site/player.html?player=<id>`; names link to it from the player table and box scores) · teamprofile ☑ (`site/team.html?team=<code>`) · budget ledger ☑ (2025+ from workbook + ESPN drafts; `docs/reconciliation/budgets.md`) · transactions ☑ (`site/transactions.html`: draft boards, transfer portal, rookie draft, trades, budgets; replaces Draft Log) · overview ☑ (`site/overview.html`, now the site root: Becker Bowl or latest week, award panels or budgets, top scorers, standings) · mvp ☑ (`site/mvp.html`: all winners + `?year=` vote detail) · owneroftheyear ☑ (`site/ooty.html`; shared `site/js/awards.js`) · halloffame ☑ (`site/hof.html`: newest class, `?year=all` inductees) · queries ☑ (`site/queries.html` "Game Finder": regular season / playoffs / all games from the season schedules and playoff matchups, a two-week playoff game counts once; filters in the query string) · playerQueries ☑ (`site/playerqueries.html` "Player Finder": starts by player/position, points, week, year, team, home/away; regular season / playoffs / all, each playoff week its own result) |
| 5a | Weekly ESPN ingest workflow | ☑ | `ingest.yml` on cron Tue + Fri 14:00 UTC, Sep–Jan (Kasey, 2026-12-05: draft the day after Labor Day, postseason through week 18 in early January) + `workflow_dispatch`; `ingest/weekly.py` picks the season, new final weeks (+ the latest again for stat corrections) and the draft when due, then `ingest.drive` → `ingest.aliases` → validate → PR with a summary (games added, changed results/starts, standings before/after, validation, needs_alias); starts `check` on the PR and closes an older open weekly PR; a new season joins `recent_seasons` on its first final week. `docs/runbook.md` (re-enable before Week 1). Auto-merge (Kasey, 2026-12-06): a weekly PR with only new games/starts and clean validation merges itself via the `AUTOMERGE_TOKEN` secret, only while main's rules require the `check` status. Player questions (Kasey, 2026-12-16): an ESPN player who might be an existing one is listed as checkboxes on the PR; ticking one runs `resolve.yml` (`ingest/resolve.py`: saves to `data/espn_links.yaml`, rebuilds the same PR); links in `players.csv` survive ESPN renames |
| 5b | Inbox upload ingest | ☑ | `inbox.yml` on a push to `inbox/**` (straight to `main` or a branch; the PR is built from `main`): `ingest/inbox.py` checks the Weekly Scoring workbook and moves it to `data/raw/workbook/`, then the shared `.github/scripts/rebuild-and-pr.sh` (also used by `ingest.yml`) rebuilds, validates and opens the PR. Pro Bowl / Futures panels now import for any season from 2025 whose sheet has them. No ESPN JSON (Kasey, 2026-12-06: no PII uploads; ESPN comes only from the ingest workflow). The workbook supplies Pro Bowl / Futures, award votes (now any season from 2024 whose sheet has the panels), budgets and trades, and the ESPN vs workbook starts report; the PR summary lists new trades, award votes, other table changes and every reconciliation line that changed |
| 5c | Issue forms for votes / trades / keepers | ☑ | `.github/ISSUE_TEMPLATE/` (Award ballot, Award winner, Trade, Keepers, Cash; fields from the legacy Apps Script forms) + `issue-to-csv.yml`: `ingest/forms.py take` checks the issue (teams, seasons, exact player names with a "did you mean", one ballot per owner per season) and saves it to `data/raw/forms/<season>/issue-<n>.json`, or comments the problems; then the shared rebuild + PR (`Closes #n`; a later edit replaces the PR). `ingest.drive` reads every saved form: award votes for seasons without workbook panels, and in the budget ledger keepers/rookie picks (when the workbook has none for the season), trades (once if the workbook lists the same one) and Bank payments. A season with no workbook sheet is built from ESPN + forms + the rules. `docs/reconciliation/forms.md`; runbook "Entering data with Issue forms". Owner/collaborator issues only. Kasey, 2026-12-06: the workbook wins; keepers/trades trust workbook → forms → ESPN; the transfer portal is a Trade + a keeper |
| 6 | Cutover + runbook | ☑ | `docs/parity.md` (old page → new page; Kasey's review boxes) + `tests/test_parity.py` (standings, finals, playoff finals, award votes vs the legacy sheets, 2011–2024: only the listed corrections differ); `site/404.html` redirects every old Google Sites path; `docs/runbook.md` complete (seeds after week 14, end of season, new season, domain move with the Cloudflare records). Interim Home / Constitution / Media HQ pages from `content/` (`build/content.py`). Live at leagueofbrothers.com (Kasey, 2026-12-23). Left for Kasey: enforce HTTPS once the certificate is issued; retire Apps Script / Sites when ready (runbook) |
| 7 (optional) | Gridiron Report | — | Dropped (Kasey, 2026-12-23): Media HQ is managed offline, since the issues name owners. The interim archive page (Phase 6) was removed |
| 9 | LOB Feed | ◐ | Design: Kasey's Claude Doc "LOB Feed design" (not in the repo). Phase 1 here: `site/feed.html` + `js/feed.js` (Feed tab, /feed, new-post bar, 2-minute refresh without the browser cache), `build/feed.py` (re-checks every post from the `feed` branch → `data/feed.json`, monthly archives, `feed.xml`), `content/feed/personas.yml` + `site/assets/feed/`, deploy on `repository_dispatch: feed`. The bot itself is the private lob-feed-bot repo |
| 8 (later) | Home page + Media HQ blog | ☑ | Home: `content/home.md` → `pages/home.json` (`build/content.py`, the built-in Markdown with images, tables, quotes and rules; no generator, Kasey 2026-12-23). Media HQ (blog, Gridiron Report, Retort, Constitution pages) removed the same day: managed offline. Nav: Players is one tab (the stats table; profiles from a player's name); at 760px and below the tabs fold into a menu button |

Legend: ☐ not started · ◐ in progress · ☑ done · ⚠ blocked (say on what)

---

## Target repo layout

```
CLAUDE.md
docs/            PLAN.md, decisions.md, data-audit.md, schema.md, runbook.md
data/
  raw/           READ-ONLY exports (see Phase 0)
    legacy/
      codepen/     original *.html pages (reference only, never served)
      apps-script/ original .gs files + form field lists (reference only)
  *.csv          master data (source of truth after backfill)
  corrections.yaml
ingest/          espn.py, drive.py, workbook.py, normalize.py, validate.py
build/           build.py (CSV → SQLite → dist/data/*.json), derive.py
site/            HTML/JS/CSS, client-rendered
tests/           pytest; fixtures from data/raw
reports/         generated review reports (missing_images, needs_alias, …); gitignored
.github/
  workflows/     check.yml, deploy.yml, ingest.yml, issue-to-csv.yml
  ISSUE_TEMPLATE/
```

---

## Phase 0 — Raw data landed (Kasey does the export; Claude Code verifies)

**Goal:** everything needed from Google and ESPN is in the repo, so nothing downstream needs Google access.

Drive sheets are exported as **one CSV per tab**, named `<sheet name> - <tab name>.csv`
(e.g. `DATA_Boxscore - Entries.csv`). Only the tabs the pipeline needs are exported.

Expected under `data/raw/`:
```
drive/indexes/   DATA_Boxscore, DATA_Boxscore_Playoffs, DATA_Player_Index, DATA_Team_Index,
                 DATA_Season_Index, DATA_Owners_Index, DATA_Awards, DATA_Transactions
                                                 (CSV per tab)
drive/seasons/   DATA_2011 … DATA_2024           (CSV: Scoring + Standings tabs; divisions live only in Standings)
drive/teams/     DATA_<team> ×8                  (CSV: Scoring + Stats; cross-check only)
drive/owners/    Data_<owner> ×10                (CSV: Stats; cross-check only)
drive/players-sample/  a few DATA_<player> files (CSV: Scoring + Stats; golden tests for personal bests)
workbook/        Weekly Scoring All Seasons.xlsx (the one .xlsx source; read with openpyxl)
espn/2025/       season.json (+ week-NN.json if pulled)
espn/2026/       season.json (+ week-NN.json once 2d runs)
images/          logos/headshots that were hosted on Google; uploader-name suffix stripped from
                 filenames (see images/README.md). Image files are LOCAL-ONLY (gitignored);
                 manifest.csv + README.md are tracked. Published copies: site/assets/img/
legacy/codepen/, legacy/apps-script/   original front end + Apps Script
```

**Tasks**
1. Write `data/raw/MANIFEST.md`: every file, tabs found, row counts, year range covered, and anything from the list above that is missing.
2. Check every tab named in `docs/data-audit.md` §4 is present. gviz gids don't survive the CSV export, so map gid → tab name using the audit.
3. Images. Index sheets store Google-hosted images as `https://lh3.googleusercontent.com/d/<DRIVE_ID>` (also hard-coded
   in the CodePen CSS: loader, failed-loader, placeholder, banner). Kasey's downloads keep their original filenames, so
   the ID → file link lives only in `data/raw/images/manifest.csv` (`drive_id,filename,mime_type`), produced from Drive
   (connector listing or a one-off Apps Script), not by Claude Code.
   - Extract every image URL from Team_Index (Logo), Player_Index (Headshot), team Stats `logo` rows, and
     `data/raw/legacy/codepen/`. Owners have no logos (Kasey, 2026-12-02): owners exist for Owner of the Year and for
     linking to teams, so Owners_Index `logo` is ignored and there is no `owners` image kind. Classify by host: Google-hosted vs ESPN CDN/other (hotlink-able, leave as is).
   - Join Google-hosted IDs to the manifest. Copy matches to `site/assets/img/<kind>/<slug>.<ext>` (kind = teams,
     players, ui) and write `data/images.csv` (`entity_type,entity_id,path,source_drive_id`).
   - Manifest columns: `drive_id,filename,drive_folder,mime_type,size_bytes,modified_time,name_collision`
     (`drive_folder` is relative to Drive's Images folder: blank = root, `Teams`, `Players`, `Web`). Match a local file
     by `drive_folder` + `filename` + `size_bytes`. Drive's zip renames same-named files (e.g. adds ` (1)`), so for rows
     with `name_collision = match_by_size` match on the name stem + size; for `same_size_verify_hash` hash both local
     copies — identical → both IDs map to either file; different → list in `missing_images` for Kasey.
   - Unmatched IDs → `missing_images` report + placeholder. Manifest files no index references → `unused_images`
     report (don't delete).

   **Checkpoint:** Kasey reviews both reports.
   **Resolved (Kasey, 2026-12-02):** published copies in `site/assets/img/` are committed and the raw image store is
   gitignored, so `ingest/images.py` only runs where the raw images exist locally (Phase 0 / re-exports, not CI).
   Karlos Williams (no headshot URL) keeps the placeholder. The 9 unused manifest images are ignored.

**Done when:** manifest committed; missing items listed for Kasey. **Checkpoint:** Kasey fills gaps.

---

## Phase 1 — Schema, skeleton, tooling

**Goal:** an empty but working pipeline with the data contract written down.

**Tasks**
1. `docs/schema.md`: one section per master CSV — columns, types, keys, allowed values, which phase fills it. Minimum set:
   `seasons`, `franchises` (stable franchise ID + name per season), `owners` (no logo column), `owner_tenure` (week-level),
   `players` (stable ID, full name, position), `player_aliases`, `games` (regular season: raw scores, bonus, final),
   `starts` (one row per player-start: game, side, slot, player_id, points), `playoff_games` (type code, round, seeds,
   HFA adjustment), `playoff_starts`, `transactions`, `award_votes`.
   Use the type codes from DATA_Boxscore_Playoffs (1 Championship, 2 Wild Card, 3 Third, 5 Fifth, 6 Consolation semi,
   7 Seventh, 0 Pro Bowl) and add one for the Futures Game.
2. Repo skeleton per the layout above; `pyproject.toml`; `Makefile` with `check`, `test`, `lint`, `validate`, `build`, `serve`.
3. `ingest/validate.py` implementing every rule in `docs/decisions.md` §5 against the CSVs (runs on empty data).
4. `.github/workflows/check.yml`: run `make check` on every PR.
5. `.gitignore`: `.env`, `dist/`, `*.sqlite`, `__pycache__/`.
6. Fill in the Commands section of `CLAUDE.md`.

**Done when:** `make check` passes on an empty dataset; CI green. **Checkpoint:** Kasey reviews `docs/schema.md` before Phase 2.

---

## Phase 2 — Backfill

### 2a. Drive 2011–2024 → CSV
- `ingest/drive.py` reads the per-tab Drive CSV exports → master CSVs. Entries → `starts`, Finals → `games`, Playoffs → `playoff_games`/`playoff_starts`,
  Owners_Index ownership history → `owner_tenure` (parse `CODE:wNsYYYY,wNsYYYY|…` correctly, including middle years; see audit §7 bug 2),
  Season_Index + season Standings tabs → `seasons` (HFA, weeks, divisions), Awards → `award_votes` (2011–2023 only;
  later seasons come from the workbook, see 2c), Transactions → `transactions`.
- Zero is a real value (audit §7 bug 4).
- Output a reconciliation report: per team-season totals vs the workbook (expect ≤16 pt diffs, audit §3).
- Known data errors are listed in `data/known_issues.yaml` (validation reports them as warnings) until 2e fixes them
  (Kasey, 2026-12-02).

### 2b. Player identity
- ~~Build `players` from Player_Index~~: done in 2a (Kasey, 2026-12-02), because `starts` needs `player_id`. 2b re-keys
  `data/images.csv` player rows from name to `player_id`.
- Build `player_aliases` for workbook abbreviations (`J. Hurts`, `Ju. Jones`, `D.Hopkins`). Resolve collisions like
  `A. Brown` using season + franchise + position + points matched against Drive Entries where years overlap.
- Anything still ambiguous → `needs_alias` report. Do not guess. **Checkpoint:** Kasey resolves the list.

### 2c. 2025 from the workbook
- `ingest/workbook.py` parses the 2025 sheet's team blocks (layout in audit §2). Recompute totals from player rows; ignore SUM cells.
- Map weekly matchups/home team from ESPN 2025 `season.json`; playoffs from ESPN (workbook side panels are free-form).
- Cross-check every team-week against ESPN; only the NH Wk 10 Demercado fix in §6 should differ.
- Already known from 2b (decisions §6 2025): RM Wk 2 K is Cam Little (`start_player` correction); store the 2025 Wk 15
  Arms empty D/ST slot as a blank-player, 0-point row and let R5 / the FK check accept a blank player only at 0 points.
- **Award votes after 2023** (Kasey, 2026-12-02): not yet entered in Drive; they exist in the workbook side panels for
  completed seasons (2024 and 2025: MVP Voting, Owner of the Year, Hall of Fame, Baker Mayfield, Jay Cutler, from
  col AM). Parse them into `award_votes`; prove the parser on 2023 against DATA_Awards first. The panels are free-form,
  so anything the parser can't read unambiguously goes to a report for Kasey, not a guess. 2026+ awards come from
  the Issue forms (5c) once the season is complete.

### 2d. ESPN fetcher + 2026
- `ingest/espn.py`: `fetch(season, week)` using `ESPN_S2`/`ESPN_SWID`, and `parse(json)` → starts/games rows.
  Endpoints and field paths: `docs/decisions.md` §7. Lineup slot 20 = bench, 21 = IR; map other slot IDs from `mSettings`
  and document the map in `docs/schema.md`. Strip personal member fields before saving raw JSON.
- Treat the API as unofficial: one module owns the base URL; on 401/403 fail with a "refresh cookies" message; on a schema change fail loudly.
- Tests use the saved JSON only (no network in tests).
- `ingest.yml` with `workflow_dispatch` inputs `season`, `weeks` so Kasey can backfill 2026 weeks 1–N from GitHub. Commits raw JSON + CSV rows via PR.

### 2e. Corrections + validation
- Encode every item in `docs/decisions.md` §6 in `data/corrections.yaml`; importers apply them and log each one.
- Add `position_exception` entries for players who started outside their main position (known: Taysom Hill 2021 QB,
  Terrelle Pryor Sr. 2013 QB; schema.md "Findings"), so slot eligibility (validate L10) passes.
- Rebuild 2024 playoffs from the workbook panels listed in §6 (Pro Bowl and Futures Game included). **Done:**
  `ingest/workbook_playoffs.py`; conventions in decisions §6 2024.
- Also the 2025 Pro Bowl (Boneheads 175–Knuckleheads 95) and Futures Game (Expansionists 83–Originalists 60) from the
  2025 panels (row 127; not in ESPN). Pro Bowl panels (2024, 2025) label the slots QB, RB, RB, WR, TE, FLEX, FLEX,
  DEF, K. Kasey: the labels are wrong, one FLEX is the WR/TE slot. Checked against positions: in all four lineups the
  second "RB" row is an RB and the FLEX pair is always one RB + one WR, so they map onto the 9 standard slots
  (2nd RB row → FLEX, FLEX WR → WRTE). Futures Game: 8 slots, no D/ST (2024 labels the WR/TE slot "WR"); ask Kasey
  whether the missing D/ST is an empty slot. **Kasey (2026-12-03): yes, an empty D/ST slot** (blank player, 0 points).
- Resolve every entry in `data/known_issues.yaml` (corrections or Kasey's ruling) until the file is empty.
- Already applied in 2a review (Kasey, 2026-12-02): finals for games 274 and 491, BB home in 2017 Fifth place
  (#41/#42), seeds carried over in 2020 #63 and 2021 #72. Game 366 is confirmed 2019 wk 12 (Arms and BB both played
  other teams in wk 11); only its Entries' week field says 11, which the master data doesn't store.
- ~~Still to check: entry bs11599 lists Calvin Ridley as RB~~: checked; only the Drive entry's position field says RB
  (not stored), he started at FLEX2 where a WR is eligible. No fix needed.
- `make validate` passes for 2011–2026. Expected-results tests pin the §6 outcomes
  (e.g. 2024 BB 11-3 / NH 8-6; 2025 NH beats Arms 110–110 at home in Wk 10; 2025 final records).

**Done when:** all master CSVs populated, validation green, reconciliation report committed. **Checkpoint:** Kasey spot-checks.

---

## Phase 3 — Build pipeline

### 3a. CSV → SQLite → JSON
- `build/build.py` loads CSVs into SQLite (build artifact only), defines views, writes `dist/data/`:
  `seasons/{year}.json` (standings, schedule, finals), `boxscores/{year}-{week}.json`, `playoffs/{year}.json`,
  `players/index.json`, `players/{id}.json`, `teams/{code}.json`, `owners.json`, `awards.json`, `transactions/{year}.json`,
  `starts/{year}.json` (for the query pages).
- Keep shapes close to what the CodePen renderers consume (audit §8); document every shape in `docs/schema.md`.
- Deterministic output (sorted keys, stable ordering) so diffs in PRs are readable.

### 3b. Derived stats + golden tests
- Port what Sheets/Apps Script computed: standings (W/L from games with the home-team-wins tie rule, PF/PA raw and with bonus),
  player Points/Starts/Avg/Rank/PosRank (all-time, per season, per franchise; regular/playoff/championship),
  personal bests (hi/lo/first score with week/year/opponent), team and owner aggregates, owner tenure–aware owner stats.
- **Golden tests:** for 2011–2023, generated values must match the legacy Drive derived sheets (Player_Index Scoring tabs,
  season Standings tabs, player-sample Stats tabs). Every mismatch is either a code bug or a documented legacy bug.
- Standings tiebreakers: implement only what's written in `docs/decisions.md`. If it isn't there yet, **stop and ask**
  (the workbook has a tiebreaker panel; Kasey confirms).

**Done when:** `make build` produces `dist/data/` and golden tests pass or have documented exceptions.

---

## Phase 4 — Front end

### 4a. Foundation + first page
- `site/js/data.js`: one fetch-and-cache module replacing every `googleJsonToObj` variant (audit §7 bug 9).
- Routing by query string (`?year=2024`, `?player=<id>`, `?team=BB`) replacing hard-coded entry points (bug 7).
- Shared header/nav, season selector, simple CSS.
- Port `standings.html` end to end. `make serve` for local preview.
- `deploy.yml`: on push to `main`, run build and publish `dist/` to GitHub Pages (Actions-based Pages deploy). Domain cutover waits for Phase 6.

**Checkpoint:** Kasey reviews the standings page live on the github.io URL before more pages are ported.

### 4b. Remaining pages
Order: boxscores → playoffboxscores → playertable → playerprofile → teamprofile → Overview → mvp → owneroftheyear →
halloffame → Draft Log → queries → playerQueries.
For each page: read the legacy file first, list behaviours to keep, port, fix the audit §7 bugs that apply, and compare
against the old live page for two or three seasons. Pre-built JSON removes the N+1 fetch problem (bug 8).

---

## Phase 5 — Ingest automation

### 5a. Weekly ESPN ingest
- `ingest.yml` on cron during the season (cron is UTC). Suggested: Tuesday after MNF for the week's results, plus Friday
  to catch stat corrections and report changes. Also `workflow_dispatch`.
- Runs fetch → parse → normalize → validate → opens a PR with a summary (games added, standings changes, diffs vs any
  existing rows, warnings, `needs_alias` list). Merging deploys.
- Note: GitHub disables scheduled workflows in public repos after 60 days without repo activity. The runbook must say
  to re-enable it before Week 1.

### 5b. Inbox upload
- Push trigger on `inbox/**`: detect file type (ESPN JSON or weekly workbook), run the same pipeline, open a PR, move the
  processed file into `data/raw/`.

### 5c. Manual data via Issue forms
- Issue forms for: award votes (MVP, Owner of the Year, Baker Mayfield, Jay Cutler, Hall of Fame), trades, keepers/draft,
  budget/cash. Field lists come from `data/raw/legacy/apps-script/`.
- `issue-to-csv.yml`: validate the issue, append CSV rows, open a PR linked to the issue, comment back with errors.

---

## Phase 6 — Cutover

- Parity checklist: every legacy page has a working replacement, compared for at least three seasons.
- Custom domain: Pages custom domain setting + DNS records (Kasey does DNS). No `CNAME` file: with the Actions-based
  deploy GitHub ignores it; the domain lives in the repo's Pages settings.
- `docs/runbook.md` for Kasey: weekly in-season steps, refreshing ESPN cookies, re-enabling the cron, adding award
  votes, starting a new season (new `seasons` row, divisions, franchise renames), what to do when a PR fails validation.
- Retire Apps Script forms and archive the Drive folder (Kasey).

---

## Phase 7 (optional) — Gridiron Report

Not required for cutover; nothing in Phases 0–6 depends on it.

- Export `DATA_Gridiron Report` (Drive ID `1Ldgz_WXWibYWZcj_OTavSHLCgPhDc38o1y_8bEdRtdk`, see `docs/data-audit.md` §4)
  to `data/raw/drive/indexes/` and add it to `data/raw/MANIFEST.md`.
- Kasey decides what it contains and whether it gets a page; then schema → ingest → build → page, same pattern as 4b.
- ~~Open question: what is in `DATA_Gridiron Report`, and does it get a page?~~ An index of the issues (Google Docs).
  Kasey, 2026-12-23: no page; Media HQ is managed offline (the issues name owners) and the Drive docs are unshared.

---

## Open questions for Kasey (Claude Code: add to this list; don't answer them yourself)
- ~~Standings tiebreaker rules / consolation ties~~: answered 2026-12-04 (decisions §3).
- ~~Division titles 2015 and 2017~~: 499 both years; answered 2026-12-04 (decisions §3).
- ~~"Championship" player stats~~: final + 2019+ semifinal; answered 2026-12-04 (decisions §3).
- Playoff format by year: number of playoff teams, wild cards, consolation games. (Known: two-week games 2011–2018;
  playoff HFA formula from 2021; Futures Game in week 18, some seasons only.)
- ~~Award vote scoring / Hall of Fame thresholds~~: answered 2026-12-04 (decisions §3).
- Pro Bowl / Futures Game teams: how are rosters chosen?
