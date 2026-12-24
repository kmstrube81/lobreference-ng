# Runbook

*For Kasey: everything the site needs during and between seasons, from a browser. In order: the weekly ESPN update,
the playoffs, uploading the workbook, the Issue forms, the end of a season, starting a new season, and the one-time
move of leagueofbrothers.com to the new site.*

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

### Auto-merge

A weekly PR **merges itself** once its check passes when it only adds new games and their starts and validation is
clean; its description says "Auto-merge: on". It waits for you ("Auto-merge: off", with the reason) when:

- an existing result changed, or player points changed in a game already on the site (ESPN stat corrections, usually
  Friday);
- trades, budget rows or award votes changed (e.g. the draft run);
- a player name is unresolved, or the import or validation failed;
- it's an inbox upload or a manual run.

Setup (done 2026-12-06):

- **Token:** a fine-grained personal access token limited to this repo, with **Contents** and **Pull requests**
  read and write, saved as the repo secret **`AUTOMERGE_TOKEN`**. The workflows open their PRs with it (they show as
  opened by you), because a PR opened with the workflow's own token doesn't start the check, and a check started any
  other way doesn't count for the PR. Merges show as made by you too; that's what lets the deploy run. **It expires**: generate a new one before the date on GitHub (Settings > Developer settings >
  Fine-grained tokens) and paste it into the same secret. Without it, the PRs still open, but the required check
  never reports on them, so you'd have to merge with the ruleset bypass.
- **Allow auto-merge:** Settings > General, turned on.
- **main requires the check:** Settings > Rules > Rulesets > the main-branch ruleset must be **Active**, target the
  default branch, and require the **check** status. Without that, auto-merge stays off, because GitHub would merge at once
  instead of waiting.

### When a PR says "needs attention"

- **Validation failed:** the errors are in the PR description. Ask Claude Code on that branch to fix them (usually a
  `data/corrections.yaml` entry or a player alias).
- **Player questions (❓ near the top):** the import met an ESPN player who might be someone already on the site
  (a new spelling or a look-alike name). Each one has checkboxes: **Same player as …** or **A different player**.
  Tick one per player, in the browser or the GitHub app. Within a few minutes the **resolve** workflow saves your
  answer to `data/espn_links.yaml` on the PR's branch, rebuilds, and rewrites the description, and the check runs
  again. If nothing else needs you, a weekly PR can then merge itself. If a tick can't be used (two boxes ticked for
  one player, say), it comments on the PR; fix the ticks and it runs again. Only you and collaborators can do this.
  A player already linked on the site is never asked about again when ESPN renames him ("Jr.", "Sr.").
- **Import failed** (other errors): the master CSVs weren't rebuilt; the error is at the end of the PR description.
  Ask Claude Code on that branch.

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

### After week 14: set the playoff seeds on ESPN

ESPN breaks ties by points scored; the league breaks them by the Constitution's Amendment 3 (head-to-head first). After
the week 14 games are final and **before the playoffs start**, set the seeds on ESPN by hand to the ones the site shows
on **Standings** > **Full Standings** (its order is the seeds, computed by Amendment 3; the weekly PR's standings table
has the same seeds).

Setting the bracket by hand doesn't change the seed number ESPN keeps for each team (2026: ESPN still had BB 4th), so
the import ignores ESPN's number and stores the Amendment 3 seeds with the playoff games. It checks them against your
week 15 bracket (1 v 4, 2 v 3, 5 v 6, 7 v 8). If they don't match, or the tiebreaker gets to a coin flip, the weekly
PR says "Import failed" with both orders, and nothing is imported until it's settled: fix the bracket on ESPN and
re-run the ingest, or ask Claude Code.

## Uploading the Weekly Scoring workbook

ESPN data only comes from the ingest workflow (scheduled, or run by hand); never upload ESPN JSON, since a browser
export carries members' names (Kasey, 2026-12-06). The inbox is for the workbook, which supplies what ESPN doesn't
have:

- **Pro Bowl and Futures Game** results, from the panels on the season's sheet;
- **award votes** (MVP, Owner of the Year, Hall of Fame, Draft Dud, Rookie of the Year, Jay Cutler), from the award
  panels, once the record keeper adds them to the season's sheet;
- **budget and trades**: Jan 1 budgets, the transfer portal, rookie draft, keeper costs and the "Trades" sentences,
  checked against every balance the workbook records (`docs/reconciliation/budgets.md`).

Every upload also re-runs the **ESPN vs workbook starts** comparison (`docs/reconciliation/workbook-vs-espn.md`: every
start where the workbook's player or points differ from ESPN; ESPN wins from 2026). The PR lists every line that
changed in it and in the other reconciliation reports, along with new trades, award votes and other table changes.

Upload the workbook after it changes, for example after a trade, after the Pro Bowl, or after award voting:

1. **First take the owners' names out, on your PC.** In the repo folder, drag the workbook onto
   **`clean-workbook.cmd`**. It saves `<name> (clean).xlsx` next to the original, with every owner's real name replaced
   by the site name ("Mr. Beaters", …); the league's names ("League of Beckers", "Becker Bowl") stay. Upload only the
   `(clean)` copy: whatever you upload is in the repo's public history for good, even though the workflow cleans its
   own copy again. If it says NOT CLEANED, don't upload; ask Claude Code.
2. On GitHub, open the **inbox** folder > **Add file** > **Upload files**, and drop in the `(clean)` workbook.
3. Commit it, either straight to `main` or to a new branch.
4. The **inbox** workflow checks the file (it must open and have a sheet for every season from 2011 on), replaces
   the owners' real names with their site names ("Mr. Beaters", …; `ingest/owner_names.py`), moves that copy
   to `data/raw/workbook/`, rebuilds and validates the data, and opens a PR titled `Inbox upload: <file>` with the
   same summary as the weekly update plus the trades, award votes and reconciliation
   changes. If you committed to a new branch, that branch is deleted once the PR is open.
5. Merge the PR when its check is green.

The run fails, and GitHub emails you, if the upload isn't the workbook or there's more than one file, or if an owner's
family name is left somewhere the name replacement didn't reach (the error says which part of the file, never the
name). Your own copy keeps the real names; only the repo's copy is changed. Nothing is moved
in that case; delete the upload and try again. A season's Pro Bowl / Futures or award panels are imported as soon as the
sheet has them (Pro Bowl / Futures with scores); until then the import notes say "no panels yet".

## End of a season

The weekly runs pick up the playoffs (weeks 15-16) and stop by themselves after week 18. What ESPN doesn't have comes
from the workbook or the forms:

1. **Pro Bowl and Futures Game:** upload the workbook once their panels have scores.
2. **Awards** (MVP, Owner of the Year, Hall of Fame, Draft Dud, Rookie of the Year, Jay Cutler): either add the panels
   to the season's sheet and upload the workbook, or have each owner file an **Award ballot** form and file the
   winners with **Award winner** forms. Not both: once the sheet has panels, the forms for that season stop counting.
3. Check the season on the site: **Overview** (champion, award winners), **Playoffs** (bracket), **MVP / Owner of the
   Year / Hall of Fame** pages.

Nothing else is needed: the Jan 1 budget deposits and the next season are built when its data arrives.

## Entering data with Issue forms

For data the workbook doesn't have (a season the workbook isn't kept for, or a trade before the next upload), use
the Issue forms: on GitHub, **Issues** > **New issue**, then pick one:

| Form | What it records |
|---|---|
| **Award ballot** | one owner's MVP 1st/2nd/3rd (5/3/1 points), Owner of the Year 1st/2nd/3rd (5/3/1) and Hall of Fame yes votes |
| **Award winner** | the Draft Dud, Rookie of the Year or Jay Cutler Award winner with its blurb, or a Hall of Fame inductee's blurb |
| **Trade** | the week, the two teams, and the players, cash and rookie picks each sends |
| **Keepers** | a team's keepers with their cost, and its rookie draft picks (`Player (via RM)` for a pick from another team) |
| **Cash** | a payment from or to the Bank (not the Jan 1 deposit, which follows the $600 / $750 rule) |

1. Fill it in and **Submit**. Player names must match the site's spelling (case and punctuation don't matter); a
   near miss comes back as "did you mean …".
2. The **issue-to-csv** workflow checks it. If something's wrong it comments on the issue with what to fix; **edit
   the issue** and it runs again. Otherwise it saves the form to `data/raw/forms/<season>/issue-<n>.json` and opens a
   PR titled like `Trade form #12: 2026 week 7 trade: CC / LM`, then comments the PR link on the issue. Editing the
   issue later opens a new PR and closes the old one.
3. Merge the PR when its check is green; that closes the issue. Form PRs never auto-merge.

**The workbook wins where it has the same data**, so nothing is counted twice:

- award forms only count for a season whose workbook sheet has no award panels (a ballot for such a season is
  turned away when it's submitted; if panels are added later, the forms stop counting);
- a Keepers form counts only when the workbook has no keeper list (for the keepers) or rookie draft results (for the
  picks) for that season. File it after the draft has been fetched, so the names are on the site;
- a trade the workbook's Trades list also has (same week, teams and items) is counted once.

For keepers and rookie picks the order of trust is **workbook, then forms, then ESPN** (Kasey, 2026-12-06): a player
the workbook or a Keepers form lists as a keeper or rookie pick is one, at that cost, even if ESPN shows him as an
auction pick (then there's no auction row). A player neither one marks is whatever ESPN says: an ESPN keeper at the
formula cost, otherwise an auction pick at ESPN's price.

**Transfer portal:** enter it as a regular Trade (week 0, the winner's rookie pick for the player) plus the player on
the winner's Keepers form at the winning bid. If the workbook's RFA results already have it, the trade counts once.

`docs/reconciliation/forms.md` lists every form and what it was used for. A season with no workbook sheet at all is
built from ESPN, the forms and the rules: Jan 1 deposits by the rule, keeper costs from the Keepers forms (else
the formula), and no workbook checkpoints to compare.

Only the repo owner and collaborators can submit (the repo is public); anyone else's issue is ignored. Each owner
gets one ballot per season (a second one points at the first issue: edit that one instead).

## Starting a new season

1. **Before week 1 (August):** re-enable the schedule (above) and check the ESPN league is renewed.
2. **Draft day:** nothing to do. The first run after the draft saves it; the PR lists the auction, keepers and rookie
   picks (it waits for you because budget rows changed). Keepers or rookie picks the workbook won't have: file a
   **Keepers** form per team after that PR is merged.
3. **First final week:** the season joins the site by itself: its row, the number of weeks, the home bonus and the
   divisions come from ESPN.

Tell Claude Code before the first PR of the season if any of these changed; the site can't learn them from ESPN:

- **a team renamed** (the site keeps the name history in `ingest/drive.py` `LINEAGE`; without an entry it keeps
  showing the old name);
- **a new owner** for a team (owner history);
- **a division renamed or teams moved between divisions** (the import stops with "ESPN divisions … !=" until it's
  updated);
- **a team joining or leaving the league** (a new ESPN team id).

## The LOB Feed

The Feed page (leagueofbrothers.com/feed, RSS at /feed.xml) shows posts from the private **lob-feed-bot** repo. Its own
runbook covers the bot (schedule, secrets, retracting a post, turning it off). On this side:

- The bot pushes posts to the `feed` branch and sends a `repository_dispatch` named `feed`; that runs **deploy** on
  `main`. Don't edit, protect or delete the `feed` branch: the bot replaces it with one fresh commit on every publish.
- The accounts' names, handles, bios and avatars are in `content/feed/personas.yml` and `site/assets/feed/` (a normal PR).
  A post whose account isn't listed there is dropped by the build (the deploy log says which).
- The bot's token can write this repo's contents. Keep it limited to this repo, and renew it in lob-feed-bot's secrets
  (`FEED_PUBLISH_TOKEN`) when it expires.

## Moving leagueofbrothers.com to the new site (one time)

The old Google Site is at **www.leagueofbrothers.com** (`www` is a CNAME to `ghs.googlehosted.com` in Cloudflare;
the bare `leagueofbrothers.com` has no address). The new site keeps **www** as its address, and the bare name
redirects to it (Kasey, 2026-12-16). Old links keep working: `site/404.html` sends every old page
(`/scoreboard`, `/teams/ninja-hippos`, `/awards/mvp`, …) to the page that replaced it.

Before you start: go through `docs/parity.md` (the old pages and their replacements) on
https://kmstrube81.github.io/lobreference-ng/, on your phone too.

1. **Verify the domain with GitHub** (stops anyone else's GitHub Pages site from using it). Your profile picture >
   **Settings** > **Pages** > **Add a domain**: `leagueofbrothers.com`. GitHub shows a TXT record. In Cloudflare
   (leagueofbrothers.com > **DNS** > **Records** > **Add record**): type **TXT**, the name GitHub shows
   (`_github-pages-challenge-kmstrube81`), the value it shows. Back on GitHub, **Verify** (can take a few minutes).
2. **Cloudflare DNS records** (leagueofbrothers.com > DNS > Records). Every record below with **Proxy status: DNS only**
   (grey cloud): GitHub can't issue the HTTPS certificate through Cloudflare's proxy.
   - Edit **`www`** (CNAME): target **`kmstrube81.github.io`** (instead of `ghs.googlehosted.com`).
   - Add four **A** records, name **`@`**: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`,
     `185.199.111.153`.
   - Add four **AAAA** records, name **`@`**: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`,
     `2606:50c0:8003::153`.
   - Leave every other record (mail, the TXT from step 1) alone.
3. **GitHub Pages:** the repo's **Settings** > **Pages** > **Custom domain**: `www.leagueofbrothers.com` > **Save**.
   Wait for "DNS check successful" and for the certificate (minutes, sometimes up to an hour; the page says when it's
   ready), then tick **Enforce HTTPS**. Nothing in the repo changes: the deploy workflow publishes to whatever domain is
   set here, and `kmstrube81.github.io/lobreference-ng/` then redirects to it.
4. **Check** on a phone and a computer: `https://www.leagueofbrothers.com` opens Home; `leagueofbrothers.com` and
   `http://www.leagueofbrothers.com` end up there too; an old link such as
   `www.leagueofbrothers.com/teams/ninja-hippos` opens that team's page.
5. **If something's wrong**, point `www` back to `ghs.googlehosted.com` in Cloudflare: the Google Site comes back as it
   was (keep its custom domain setting until step 6).
6. **About a week later, retire the old system:**
   - Google Sites: **Settings** > **Custom domains**: remove `www.leagueofbrothers.com`; leave the site unpublished or
     archived.
   - Apps Script forms: turn off **Accepting responses** on each Google Form and delete the script triggers
     (the Issue forms replace them).
   - Drive: archive the folder. Media HQ (the Gridiron Report, the Retort, the Constitution) is managed offline (Kasey,
     2026-12-23), so nothing on the site links to Drive.
