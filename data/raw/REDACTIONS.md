# Changes made to raw exports before publishing

`data/raw/` is otherwise read-only. These edits were made once, on 2026-12-02, with Kasey's
approval, only to remove personal data before the repo went public. Unredacted originals are
kept locally in the gitignored `private/` folder and are never committed.

| Files | Change |
|---|---|
| `espn/2025/season.json`, `espn/2026/season.json` | Removed `firstName`, `lastName`, `displayName`, `notificationSettings` from `members[]`. Replaced every member SWID (`{GUID}`) with `member-1`…`member-9`, consistently within each file (so `teams[].owners` / `primaryOwner` still join to `members[].id`). No other fields changed. |
| `legacy/apps-script/*.gs` (7 files) | Replaced the two hard-coded `approvedSubmitters` email addresses with `owner@example.com` / `owner2@example.com`. |
| `workbook/Weekly Scoring All Seasons.xlsx` | Blanked `dc:creator` and `cp:lastModifiedBy` in `docProps/core.xml`. All other zip entries are byte-identical to the original. |
| `images/**`, `images/manifest.csv` | Removed the uploader-name suffix from filenames; see `images/README.md`. |
