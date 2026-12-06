# Runbook

*For Kasey. Phase 6 completes it (new season setup, award votes, failed validation); this first part covers the
weekly ESPN update (Phase 5a) and uploading the workbook (Phase 5b).*

## Weekly ESPN update (in season)

The **ingest** workflow (`.github/workflows/ingest.yml`) runs by itself on **Tuesdays and Fridays at 14:00 UTC**
(9 AM Eastern in winter, 10 AM in summer), **September through January**:

- **Tuesday** picks up the week that ended with Monday Night Football.
- **Friday** fetches that week again, for ESPN's stat corrections.
- **Draft:** the first run after the draft (the day after Labor Day) also saves the draft (auction prices, keepers) and
  last season's player totals.
- **Quiet runs:** when nothing changed (before the draft, off weeks, after week 18), the run ends without a PR.

Each run that finds new data opens a pull request titled `ESPN <season> update (weeks: …)`, which:

- lists the games added, any existing results or player points that changed (stat corrections), the season's
  standings before and after, validation results, and any player names that need an alias;
- starts the **check** workflow by itself; merge when it's green, and merging publishes the site;
- replaces an older weekly PR that's still open: the old one is closed with a link to the new one, since the new one
  includes its data.

### When a PR says "needs attention"

- **Validation failed:** the errors are in the PR description. Ask Claude Code on that branch to fix them (usually a
  `data/corrections.yaml` entry or a player alias).
- **Import failed:** the master CSVs weren't rebuilt; the error is at the end of the PR description.

### When the run itself fails (GitHub emails you)

- **"refresh the cookies"** (ESPN 401/403, or a login page instead of data): the cookies have expired. Sign in to
  ESPN in a browser, copy the `espn_s2` and `SWID` cookies, and paste them into the repo secrets `ESPN_S2` and
  `ESPN_SWID` (Settings > Secrets and variables > Actions). Then run the workflow by hand (below).
- **"unexpected response shape":** ESPN changed its API. Ask Claude Code to look at `ingest/espn.py`.

### Before Week 1 every season: re-enable the schedule

GitHub **turns off scheduled workflows in a public repo after 60 days with no repo activity**, which the off-season
always is. Every August/September:

1. Actions > **ingest**. If there's a yellow banner saying the workflow was disabled, click **Enable workflow**.
2. Check that the ESPN league has been renewed for the new season.
3. Optional test: **Run workflow** with every field empty. Before the draft it ends with "No new data from ESPN".

### Running it by hand

Actions > **ingest** > **Run workflow**:

- **All fields empty:** the same as the scheduled run (finished weeks, plus the draft when due).
- **With a season:** fetches exactly what you ask for. For example, season `2025` with weeks `1-17` re-pulls those
  weeks, and the draft box re-pulls the draft. These PRs are never closed automatically.

## Uploading the Weekly Scoring workbook

Pro Bowl and Futures Game results aren't on ESPN, so they come from the workbook's panels. After they're filled in
(and whenever else the workbook should be re-read):

1. On GitHub, open the **inbox** folder > **Add file** > **Upload files**, and drop in the workbook (`.xlsx`, any name).
2. Commit it, either straight to `main` or to a new branch.
3. The **inbox** workflow checks the file (it must open and have a sheet for every season from 2011 on), moves it
   to `data/raw/workbook/`, rebuilds and validates the data, and opens a PR titled `Inbox upload: <file>` with the
   same summary as the weekly update. If you committed to a new branch, that branch is deleted once the PR is open.
4. Merge the PR when its check is green.

The run fails, and GitHub emails you, if the upload isn't the workbook or there's more than one file. Nothing is moved
in that case; delete the upload and try again. A season's Pro Bowl / Futures panels are imported as soon as the sheet
has them with scores; until then the import notes say "no panels yet".
