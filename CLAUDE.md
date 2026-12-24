# League of Brothers stat site — Claude Code instructions

Historical stat site for a private ESPN fantasy football league (2011–present), being rebuilt
from Google Sheets + Apps Script + CodePen into a static, client-rendered site on GitHub Pages
with a Python build pipeline. Owner/reviewer: Kasey.

## Read these first (every session)
1. `docs/PLAN.md` — phased plan and **status table**. Work only on the current phase.
2. `docs/decisions.md` — agreed decisions, league rules (§3), validation rules (§5), data corrections (§6).
3. `docs/data-audit.md` — source inventory, workbook/Drive/ESPN structure, known front-end bugs (§7).

If these docs disagree, `docs/decisions.md` wins. If the docs and the data disagree, report it — don't pick one silently.

## Ground rules
- **Read before theorizing.** Before describing or porting how something works, read the actual source in
  `data/raw/legacy/codepen/`, `data/raw/legacy/apps-script/`, or the rest of `data/raw/`. Quote file + line when explaining.
- **League rules are never inferred from data.** They come from `docs/decisions.md` §3. If you need a rule
  that isn't written down (tiebreakers, playoff formats by year, award scoring), stop and ask.
- **`data/raw/` is read-only.** Never edit raw exports. Every fix goes in `data/corrections.yaml` with
  `reason` and `source` fields, and is applied by the import scripts with a log line.
- **Generated files are never hand-edited** (`dist/`, `build/out/`, the SQLite DB). Regenerate them.
- **Secrets:** ESPN cookies come only from env vars `ESPN_S2` and `ESPN_SWID` (GitHub Actions secrets, or a
  gitignored `.env` locally). Never print, log, commit, or echo them. Don't call ESPN from this session unless
  Kasey asks; use saved JSON in `data/raw/espn/` as fixtures.
- **Public repo:** strip personal fields (member first/last names, SWIDs, emails) from any ESPN JSON before it is
  committed.
- **Dependencies:** Python 3.12, stdlib + `openpyxl` + `requests` + `PyYAML` (for `data/corrections.yaml`; approved 2026-12-02) (+ `pytest`, `ruff` for dev). Front end is vanilla
  JS/HTML/CSS with no build step. Ask before adding anything else.
- **Images are matched only through `data/raw/images/manifest.csv`** (Drive file ID → local filename). Never match
  an image by eye, filename similarity, or order. A Drive ID with no manifest row → use the placeholder image and
  list it in the `missing_images` report for Kasey.
- **Ambiguous player names are never guessed.** Unresolved names go to the `needs_alias` report and fail validation.

## How to work
- One task from the current phase at a time. Small commits, one PR per task or tight group of tasks.
- Before finishing a task: run `make check` (lint + tests + data validation, once Phase 1 sets it up).
- End every task with a short report: what changed, what was verified (and how), open questions for Kasey.
- Update the status table in `docs/PLAN.md` when a task is done.
- PR descriptions explain *why* for any non-obvious design choice — Kasey reviews everything and wants the reasoning.
- **Stop and ask Kasey** when: a league rule is missing or unclear; a correction would change a W/L, a standings
  position, a champion, or an award; you want to rename/remove a CSV column or change a JSON shape a page consumes;
  two sources disagree and `docs/decisions.md` §2 doesn't say which wins.

## Quick reference
- ESPN league ID `959021`. Team IDs: 1 Aaron's 499 · 2 Christian Coalition · 3 Ninja Hippos · 4 Raging Marshalls ·
  6 Dirt Burrow Armadillos · 7 USA Brother Beaters · 9 Lodge Moose · 11 MacTowne Barn Raisers.
- Site team codes: BB, 499, NH, RM, CC, Arms, LM, BR. Franchise name history: `docs/data-audit.md` §2.
- Regular season = weeks 1–14 (2011: 1–13). Playoffs, Pro Bowl, Futures Game never feed standings.
- Starting lineup = 9 slots: QB, RB, WR, WRTE (WR/TE), TE, FLEX1, FLEX2, DST, K.

## Commands
Every `make <task>` is a one-liner into `tasks.py`; on Windows (no make) run `python tasks.py <task>` instead.
- `make install`: install runtime + dev deps from `pyproject.toml` (`pip install ".[dev]"`).
- `make check`: lint + tests + data validation. **Run before finishing every task**; CI runs the same on every PR
  (`.github/workflows/check.yml`, required to merge into `main`).
- `make lint` (`ruff check` + `ruff format --check`; fix with `python -m ruff format .`) · `make test` (pytest) ·
  `make validate`.
- `python -m ingest.validate [--data DIR]`: validate master CSVs (rule IDs S*/R*/L*/C* are listed in the module docstring).
- `python -m ingest.drive`: rebuild every master CSV: 2011–2024 from `data/raw/drive/`, then 2025 (workbook + ESPN)
  and 2026+ (ESPN; finished weeks only) via `ingest/recent_seasons.py` (needs the workbook aliases), the 2024 playoffs and
  2024–2025 Pro Bowl/Futures from the workbook panels (`ingest/workbook_playoffs.py`), then `data/corrections.yaml`, then the 2025+ budget ledger (`ingest/budgets.py`: workbook + ESPN drafts) (+ the
  committed `docs/reconciliation/drive-vs-workbook.md`, `workbook-vs-espn.md`, `workbook-playoffs.md` and `budgets.md`). Never hand-edit `data/*.csv`; a test fails if they drift from a fresh run.
  `players.csv` also takes every starter in the saved ESPN weeks (`ingest/players.py`), so after an ESPN pull rerun
  `ingest.drive` then `ingest.aliases`. ESPN spelling variants of existing players go in `data/espn_links.yaml` (Kasey answers them by ticking boxes on the ingest PR: `ingest/resolve.py`, **resolve** workflow; a link already in `players.csv` survives an ESPN rename).
- `python -m ingest.aliases`: map workbook player labels to `player_id` (writes the `workbook` rows of
  `data/player_aliases.csv` + `docs/reconciliation/workbook-aliases.md`). Each importer owns only its own `source` rows.
- `python -m ingest.espn status|season|weeks|draft` (`--season 2025 --weeks 1-17`; `draft` = draft picks + the previous season's player totals): fetch ESPN JSON into `data/raw/espn/`,
  personal fields stripped. Needs `ESPN_S2`/`ESPN_SWID` (never print them). Preferred: the **ingest** workflow
  (Actions > ingest > Run workflow), which uses the repo secrets and opens a PR.
- `python -m ingest.weekly fetch|summary`: the weekly ingest (Phase 5a; the **ingest** workflow runs it Tue + Fri, Sep–Jan): `fetch` picks
  the season, the final weeks not saved yet (+ the latest again) and the draft when due; `summary --before DIR` writes the PR body.
  Kasey's steps (cookies, re-enabling the schedule before Week 1) are in `docs/runbook.md`.
- `python -m ingest.owner_names FILE [OUT]` (or drag the workbook onto `clean-workbook.cmd`): replace owners' real names in a workbook with their pseudonyms (Kasey, 2026-12-23;
  the inbox runs it on every upload, so the committed workbook never has them). Never write a real owner name in the repo.
- `python -m ingest.inbox`: the inbox upload (Phase 5b; the **inbox** workflow on a push to `inbox/**`): checks the uploaded Weekly
  Scoring workbook and moves it to `data/raw/workbook/`. Both workflows then run `.github/scripts/rebuild-and-pr.sh`
  (`ingest.drive` → `ingest.aliases` → validate → PR with the `ingest.weekly summary` body).
- `python -m ingest.forms take --event FILE --errors FILE`: the Issue forms (Phase 5c; the **issue-to-csv** workflow on an
  issue opened/edited): checks the form and saves it to `data/raw/forms/<season>/issue-<n>.json`; `ingest.drive` reads
  every saved form (award votes, and keepers/rookie picks/trades/Bank payments in `ingest/budgets.py`; the workbook wins
  where it has the same data; `docs/reconciliation/forms.md`). Labels in `.github/ISSUE_TEMPLATE/` must match `LABELS`.
- `data/known_issues.yaml`: known validation errors (warnings until fixed); remove an entry in the PR that fixes it.
- `python ingest/raw_manifest.py`: regenerate `data/raw/MANIFEST.md` + `gid_map.csv` after any change in `data/raw/`
  (`--check` fails if stale; part of `validate`).
- `python ingest/images.py`: re-match images and republish `site/assets/img/` + `data/images.csv`. Needs the
  **local-only** raw images in `data/raw/images/`; if they're missing (git checkouts can delete them), restore with
  `git restore --source=7c1d7f8 --worktree -- data/raw/images` then `git checkout -- data/raw/images/README.md`.
- `make build`: CSV → SQLite (`build/out/lob.sqlite`) → `dist/` (= `site/` + `data/*.json`, shapes in `docs/schema.md`
  "Site JSON"); never hand-edit `dist/`. `make serve`: preview on http://localhost:8000.
- Front end (`site/`, no build step): pages are `site/<page>.html` + `site/js/<page>.js` (ES modules). Every page loads
  data only through `site/js/data.js` and gets its header, nav (`PAGES` list), footer, `?year=` routing and season
  selector from `site/js/common.js`; box score lineups and headshots (ESPN fallback) from `site/js/lineup.js`; shared styles in `site/css/site.css`. Add each ported page to `PAGES`.
  `tests/test_site.py` checks file references, imports, JS syntax (node) and the JSON fields the pages read.
- Deploy: `.github/workflows/deploy.yml` runs `make build` on every push to `main` and publishes `dist/` to GitHub Pages.
- LOB Feed (Kasey, 2026-12-23): the private **lob-feed-bot** repo writes posts to this repo's `feed` branch (one orphan commit,
  replaced each time; never edit it by hand) and sends `repository_dispatch: feed`, which runs the deploy on `main`.
  `build/feed.py` re-checks every post (personas in `content/feed/personas.yml`) → `data/feed.json` + `feed.xml`; page `site/feed.html`.
- Branches: one per task off `main`, PR into `main` (no stacked PRs); head branches auto-delete on merge.
