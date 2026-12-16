#!/usr/bin/env bash
# Shared by ingest.yml (ESPN), inbox.yml (uploads) and issue-to-csv.yml (issue forms): rebuild the master CSVs from data/raw, validate, and open a PR
# whose description is `python -m ingest.weekly summary`. Run from the repo root after new raw data has landed and
# reports/weekly/fetch.json says what it was.
#
# Env: KIND (weekly | espn | inbox | form; weekly PRs supersede older open weekly PRs for the season, form PRs older
# ones for the same issue), BEFORE (copy of data/*.csv taken before the run), LOGS (scratch dir; the PR's URL is left
# in $LOGS/pr_url), WEEKS (manual ESPN runs), ISSUE (forms), GH_TOKEN, AUTOMERGE_TOKEN (optional), and PR_URL +
# PR_BRANCH when resolve.yml reruns it on an existing PR (commit to that branch and rewrite its description).
#
# Auto-merge (Kasey, 2026-12-06): a weekly PR merges itself once the check passes when it only adds new games and their
# starts and validation is clean (`ingest.weekly summary --hold-out` lists anything else: changed results or points,
# trades/votes, unresolved names). It's enabled with AUTOMERGE_TOKEN, a fine-grained token of Kasey's (Contents + Pull
# requests write on this repo): a merge made with the workflow's own GITHUB_TOKEN wouldn't trigger the deploy. It's
# only enabled when main's rules require the "check" status, since otherwise `gh pr merge --auto` merges at once.
# Inbox, issue form and manual PRs always wait for Kasey.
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

python -m ingest.weekly summary --before "$BEFORE" --validate-log "$LOGS/validate.log" --out "$LOGS/body.md"   --hold-out "$LOGS/hold.txt"
if [ -f "$LOGS/import.failed" ]; then
  { echo; echo "### ⚠️ Import failed (master CSVs not rebuilt)"; echo; echo '```'; tail -n 30 "$LOGS/import.log"; echo '```'; } >> "$LOGS/body.md"
fi
main_requires_check() {
  # Repository rulesets, then classic branch protection (404 when there is none).
  gh api "repos/${GITHUB_REPOSITORY}/rules/branches/main"     --jq '[.[] | select(.type == "required_status_checks") | .parameters.required_status_checks[].context]'     2>/dev/null | grep -q '"check"' && return 0
  gh api "repos/${GITHUB_REPOSITORY}/branches/main/protection/required_status_checks" --jq '.contexts'     2>/dev/null | grep -q '"check"'
}
automerge=no
if [ "$KIND" != weekly ]; then
  why="inbox uploads, issue forms and manual runs always wait for you"
elif [ -f "$LOGS/validate.failed" ] || [ -f "$LOGS/import.failed" ]; then
  why="the import or validation failed"
elif [ -s "$LOGS/hold.txt" ]; then
  why="$(paste -sd ';' "$LOGS/hold.txt" | sed 's/;/; /g')"
elif [ -z "${AUTOMERGE_TOKEN:-}" ]; then
  why="the AUTOMERGE_TOKEN secret isn't set"
elif ! main_requires_check; then
  why="main's rules don't require the check, so auto-merge would merge before it runs"
else
  automerge=yes
fi
if [ "$automerge" = yes ]; then
  { echo; echo "**Auto-merge: on.** Only new games and their starts, validation clean: this PR merges itself when the check passes."; } >> "$LOGS/body.md"
else
  { echo; echo "**Auto-merge: off** (${why}). Merge by hand when the check passes."; } >> "$LOGS/body.md"
fi
{ echo; echo "Run ${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}."; echo
  python -m ingest.resolve state --kind "$KIND"; } >> "$LOGS/body.md"  # hidden: lets resolve.yml repeat the run

if [ "$KIND" = form ]; then
  title="$(log title)"
elif [ "$KIND" = inbox ]; then
  title="Inbox upload: $(log file) (newest season ${season})"
else
  weeks=$(python -c "import json; print(','.join(map(str, json.load(open('reports/weekly/fetch.json'))['weeks'])))")
  draft=""
  if [ -n "$(git diff --cached --name-only --diff-filter=A -- '*draft.json')" ]; then draft="; draft"; fi
  title="ESPN ${season} update (weeks: ${weeks:-${WEEKS:-none}}${draft})"
fi
if [ -f "$LOGS/validate.failed" ] || [ -f "$LOGS/import.failed" ]; then title="$title: needs attention"; fi

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
if [ -n "${PR_URL:-}" ]; then
  # resolve.yml: Kasey answered the PR's player questions; update that PR in place. The branch was checked out with
  # AUTOMERGE_TOKEN when it's set, so this push fires the PR's check like a normal push. The description is edited
  # with GITHUB_TOKEN, whose events start no workflow (so the edit doesn't run resolve.yml again).
  branch="$PR_BRANCH"
  git commit -q -m "$title" -m "Player questions answered on the PR; ${GITHUB_WORKFLOW} workflow (run ${GITHUB_RUN_ID})."
  git push -q origin "HEAD:refs/heads/${branch}"
  gh pr edit "$PR_URL" --title "$title" --body-file "$LOGS/body.md"
  if [ -z "${AUTOMERGE_TOKEN:-}" ]; then gh workflow run check.yml --ref "$branch"; fi
  url="$PR_URL"
  echo "Updated $url"
else
  prefix="ingest/${KIND}-${season}-"
  if [ "$KIND" = form ]; then prefix="ingest/form-${ISSUE}-"; fi
  branch="${prefix}${GITHUB_RUN_ID}"
  git checkout -q -b "$branch"
  git commit -q -m "$title" -m "Made by the ${GITHUB_WORKFLOW} workflow (run ${GITHUB_RUN_ID})."
  git push -q origin "$branch"
  # A PR opened with the workflow's GITHUB_TOKEN doesn't trigger workflows, so the check wouldn't run on it. A check
  # started by workflow_dispatch runs on the same commit but isn't linked to the PR, so it doesn't satisfy main's
  # required check (seen on 2026-12-08: PR blocked, no checks reported). So the PR is opened with AUTOMERGE_TOKEN
  # (Kasey's token), which fires the normal pull_request event; without it, the dispatched check is the fallback and
  # the PR needs a merge that bypasses the rule.
  if [ -n "${AUTOMERGE_TOKEN:-}" ] && url=$(GH_TOKEN="$AUTOMERGE_TOKEN" gh pr create --base main --head "$branch"     --title "$title" --body-file "$LOGS/body.md"); then
    :
  else
    url=$(gh pr create --base main --head "$branch" --title "$title" --body-file "$LOGS/body.md")
    gh workflow run check.yml --ref "$branch"
  fi
  echo "Opened $url"
fi
echo "$url" > "$LOGS/pr_url"
if [ "$automerge" = yes ]; then
  GH_TOKEN="$AUTOMERGE_TOKEN" gh pr merge "$url" --auto --merge     || gh pr comment "$url" --body "Couldn't turn on auto-merge (see the run log); merge by hand when the check passes."
fi

# A weekly run starts from main and re-fetches every final week main lacks (and the draft if main lacks it), so it
# holds everything an older unmerged weekly PR for this season has; a form PR holds the issue as last edited. Other
# PRs are never closed.
if [ -z "${PR_URL:-}" ] && { [ "$KIND" = weekly ] || [ "$KIND" = form ]; }; then
  for n in $(gh pr list --state open --json number,headRefName \
      --jq ".[] | select(.headRefName | startswith(\"${prefix}\")) | select(.headRefName != \"$branch\") | .number"); do
    gh pr close "$n" --delete-branch --comment "Superseded by $url (it includes this PR's data)."
  done
fi
