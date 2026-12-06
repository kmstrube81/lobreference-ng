#!/usr/bin/env bash
# Shared by ingest.yml (ESPN) and inbox.yml (uploads): rebuild the master CSVs from data/raw, validate, and open a PR
# whose description is `python -m ingest.weekly summary`. Run from the repo root after new raw data has landed and
# reports/weekly/fetch.json says what it was.
#
# Env: KIND (weekly | espn | inbox; weekly PRs supersede older open weekly PRs for the season), BEFORE (copy of
# data/*.csv taken before the run), LOGS (scratch dir), WEEKS (manual ESPN runs), GH_TOKEN. Sets nothing; prints the PR.
set -euo pipefail

log() { python -c "import json, sys; print(json.load(open('reports/weekly/fetch.json')).get(sys.argv[1]) or '')" "$1"; }
season=$(log season)

python ingest/raw_manifest.py
# Keep going on failure: the PR still opens, with the error in its description, so nothing is lost.
{ python -m ingest.drive && python -m ingest.aliases; } > "$LOGS/import.log" 2>&1 || echo failed > "$LOGS/import.failed"
python tasks.py validate > "$LOGS/validate.log" 2>&1 || echo failed > "$LOGS/validate.failed"
tail -n 20 "$LOGS/import.log" "$LOGS/validate.log"

git add -A data docs/reconciliation inbox
if [ "$KIND" = inbox ]; then
  changed=$(git diff --cached --name-only)
else
  # Re-fetched ESPN JSON that changes no table (e.g. season.json status fields) isn't worth a PR.
  changed="$(git diff --cached --name-only --diff-filter=A)$(git diff --cached --name-only -- . ':!data/raw')"
fi
if [ -z "$changed" ]; then echo "Nothing new: no PR."; exit 0; fi

python -m ingest.weekly summary --before "$BEFORE" --validate-log "$LOGS/validate.log" --out "$LOGS/body.md"
if [ -f "$LOGS/import.failed" ]; then
  { echo; echo "### ⚠️ Import failed (master CSVs not rebuilt)"; echo; echo '```'; tail -n 30 "$LOGS/import.log"; echo '```'; } >> "$LOGS/body.md"
fi
{ echo; echo "Run ${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}."; } >> "$LOGS/body.md"

if [ "$KIND" = inbox ]; then
  title="Inbox upload: $(log file) (newest season ${season})"
else
  weeks=$(python -c "import json; print(','.join(map(str, json.load(open('reports/weekly/fetch.json'))['weeks'])))")
  draft=""
  if [ -n "$(git diff --cached --name-only --diff-filter=A -- '*draft.json')" ]; then draft="; draft"; fi
  title="ESPN ${season} update (weeks: ${weeks:-${WEEKS:-none}}${draft})"
fi
if [ -f "$LOGS/validate.failed" ] || [ -f "$LOGS/import.failed" ]; then title="$title: needs attention"; fi

branch="ingest/${KIND}-${season}-${GITHUB_RUN_ID}"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git checkout -q -b "$branch"
git commit -q -m "$title" -m "Made by the ${GITHUB_WORKFLOW} workflow (run ${GITHUB_RUN_ID})."
git push -q origin "$branch"
url=$(gh pr create --base main --head "$branch" --title "$title" --body-file "$LOGS/body.md")
echo "Opened $url"
# PRs opened with GITHUB_TOKEN don't trigger workflows; workflow_dispatch is the exception.
gh workflow run check.yml --ref "$branch"

# A weekly run starts from main and re-fetches every final week main lacks (and the draft if main lacks it), so it
# holds everything an older unmerged weekly PR for this season has. Other PRs are never closed.
if [ "$KIND" = weekly ]; then
  for n in $(gh pr list --state open --json number,headRefName \
      --jq ".[] | select(.headRefName | startswith(\"ingest/weekly-${season}-\")) | select(.headRefName != \"$branch\") | .number"); do
    gh pr close "$n" --delete-branch --comment "Superseded by $url (it includes this PR's data)."
  done
fi
