# Parity checklist (Phase 6)

Every page of the old site (www.leagueofbrothers.com, Google Sites + CodePen embeds, navigation read 2026-12-16) and
what replaced it. Old addresses redirect to the new page (`site/404.html`; `tests/test_site.py::test_legacy_redirects`
checks every one below is covered).

**Compared automatically, every season the old sheets have (2011-2024):** `tests/test_parity.py` checks the site's
standings (W-L, points for/against, division/home/away records), every regular-season final, every playoff and Pro Bowl
final, and every award vote total against the Google Sheets the old pages read (each season's Standings tab,
DATA_Boxscore Finals, DATA_Boxscore_Playoffs Final, DATA_Awards). The only differences are the ones Kasey decided,
each listed in the test with its reason:

- 2011 has no divisions;
- 2017: the week 13 Finals typo (499 126) and the Fifth place home side (BB);
- 2021: the Fifth place Arms final (84);
- 2022: the week 1 Arms final (126);
- 2024: the semifinal is no longer counted as a regular-season game (BB 11-3, NH 8-6), and 2024 awards come from the
  workbook (the old sheet stops at 2023).

Player totals (regular season, playoffs, championship; all-time, by season, by team) are compared tab by tab with the
Player_Index sheets in `tests/test_player_stats.py`, team and owner totals with their Stats tabs.

**Kasey's check:** open each new page on the github.io preview (and on a phone), try two or three seasons, and tick
the box. Anything that looks wrong goes back to Claude Code before the domain moves (runbook, "Moving
leagueofbrothers.com").

| ✓ | Old page (path) | New page | Compared automatically | Old bugs fixed (data-audit §7) |
|---|---|---|---|---|
| ☐ | League of Brothers Home (`/league-of-brothers-home`) | `home.html` (the old text, linked to the new pages) | — | — |
| ☐ | Overview (`/overview`) | `overview.html` | award winners, standings, top-20 scorers (test_site overview contract) | OOTY panel crashed (1); top-scorer condition (10) |
| ☐ | Draft/Trade Log (`/DraftTrade-Log`) | `transactions.html` (draft boards, portal, rookie draft, trades, budgets) | budgets balance every season (test_player_stats, test_site) | — |
| ☐ | Standings (`/standings`) | `standings.html` | test_parity, 2011-2024 | seeds follow the Constitution tiebreaker (Amendment 5 was ignored) |
| ☐ | Scoreboard (`/scoreboard`) | `boxscores.html` | test_parity finals; every box score adds up to its final | zero-point starts vanished (4); FLEX2 `break` (6) |
| ☐ | Playoffs (`/playoffs`) | `playoffs.html` (box scores + bracket) | test_parity playoff finals | bracket home score, place-game seeds (5) |
| ☐ | Teams (`/teams/<team>`, one page per team) | `team.html?team=<code>` (one page, team picker) | team totals and scoring tabs (test_player_stats) | owner awards disappeared (3); ownership years (2); fixed to one team (7) |
| ☐ | Players > Regular Season Stats (`/players/regular-season-stats`) | `players.html` (regular, playoffs, championship) | every Player_Index tab | duplicate helper (9) |
| ☐ | Players > Profiles (`/players/profiles`) | `player.html?player=<id>` | personal bests and badges vs the sample player sheets | fixed to Aaron Rodgers (7) |
| ☐ | Beatermetrics > Queries (`/beatermetrics/queries`) | `queries.html` (Game Finder) | records add up to the standings (test_site queries contract) | — |
| ☐ | Beatermetrics > Player Queries (`/beatermetrics/player-queries`) | `playerqueries.html` (Player Finder) | — | — |
| ☐ | Awards > MVP (`/awards/mvp`) | `mvp.html` | test_parity vote totals | one fetch per player (8) |
| ☐ | Awards > Owner of the Year (`/awards/owner-of-the-year`) | `ooty.html` | test_parity vote totals | page crashed (1) |
| ☐ | Awards > Hall of Fame (`/awards/hall-of-fame`) | `hof.html` | test_parity vote totals | fixed to 2016 (7) |
| — | Media HQ > The Gridiron Report Archives (`/media-hq/the-gridiron-report-archives`) | not replaced (Kasey, 2026-12-23: Media HQ is managed offline); the old address goes to Home | — | — |
| — | Media HQ > League Constitution (`/media-hq/league-constitution`) | not replaced (Kasey, 2026-12-23: Media HQ is managed offline); the old address goes to Home | — | — |
| — | Media HQ > The Gridiron Retort (`/media-hq/the-gridiron-retort`) | not replaced (Kasey, 2026-12-23: Media HQ is managed offline); the old address goes to Home | — | — |
| — | Admin (`/admin`) | not replaced: the Issue forms, the inbox upload and the runbook do its job | — | — |
