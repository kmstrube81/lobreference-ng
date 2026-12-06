# Inbox

Upload the **Weekly Scoring workbook** (`.xlsx`, any file name) here from the GitHub website: open this folder,
**Add file > Upload files**, then commit (straight to `main` or to a new branch, either works).

The **inbox** workflow then checks the file, moves it to `data/raw/workbook/Weekly Scoring All Seasons.xlsx`,
rebuilds the data, validates it, and opens a pull request with a summary. Merge it when its check is green; merging
publishes the site. One file per upload. If the upload went to a new branch, that branch is deleted once the PR is open.

The workbook brings in the Pro Bowl / Futures Game, award votes, budgets and trades, and re-checks every start
against ESPN (`docs/runbook.md`). **Don't upload ESPN JSON** (it carries members' names): ESPN data comes from the
**ingest** workflow.
