# data/raw/images

**The image files here are local-only (gitignored, Kasey 2026-12-02).** Only `manifest.csv` and this
README are tracked. The published copies, renamed to entity slugs, are committed under
`site/assets/img/` and listed in `data/images.csv`; regenerate them with `python ingest/images.py`
on a machine that has the raw images.

Images downloaded from the league's Google Drive `Images` folder, plus `manifest.csv`
(Drive file ID → filename), which is the **only** way to link a Drive ID to a local file.

## Filename normalization (2026-12-02, requested by Kasey)

The Google Form that collected these uploads appended ` - <uploader name>` to every filename.
That suffix was removed from both the local files and the `filename` column of `manifest.csv`
(684 files, all in `Players/`). Nothing else in the manifest changed.

Drive's zip download renamed same-named files by appending ` (N)` after the uploader suffix
(`i - <uploader> (1).png`). Those copies are now named `<stem>__zipN.<ext>` (`i__zip1.png`) so they
cannot collide with files whose real Drive name contains `(N)` (`i (1).png`).

Matching rule for manifest rows with `name_collision` set: compare the local name with any
`__zipN` removed against the manifest `filename`, plus `drive_folder` and `size_bytes`
(and a content hash for `same_size_verify_hash`). Verified after the rename: all 699 manifest
rows resolve to a local file this way.
