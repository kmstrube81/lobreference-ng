"""Match Google-hosted images to local files and publish them under site/assets/img/.

Phase 0, task 3. Stdlib only.

Sources of image references (docs/PLAN.md Phase 0 task 3):
  - Team_Index `Logo`, and team Stats `logo` rows (must agree with Team_Index)
  - Player_Index `Headshot` (sample-player Stats `headshot` rows must agree)
  - legacy CodePen pages: UI images, role taken from how the page uses them
Owners have no logos by design (Owners_Index `logo` is ignored).

A Drive ID is linked to a file ONLY through data/raw/images/manifest.csv. Matching rules
(see data/raw/images/README.md):
  - no name_collision:        drive_folder + filename + size_bytes, exact
  - match_by_size:            drive_folder + filename stem (local `__zipN` removed) + size_bytes, exactly one hit
  - same_size_verify_hash:    all local candidates with that stem + size are hashed; identical -> use one,
                              different -> unresolvable (we can't tell which ID is which file)
Anything unresolved gets the placeholder and a row in reports/phase0/missing_images.csv.
Manifest rows nothing references go to reports/phase0/unused_images.csv (nothing is deleted).

Outputs:
  site/assets/img/{teams,players,ui}/<slug>.<ext>   (generated; this script owns these folders)
  data/images.csv                                   entity_type,entity_id,path,source_drive_id
  reports/phase0/missing_images.csv, unused_images.csv  (gitignored, for Kasey)

Usage:  python ingest/images.py
"""

from __future__ import annotations

import csv
import hashlib
import re
import shutil
import sys
import unicodedata
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
IMAGES = RAW / "images"
DRIVE = RAW / "drive"
LEGACY = RAW / "legacy" / "codepen"
SITE_IMG = ROOT / "site" / "assets" / "img"
IMAGES_CSV = ROOT / "data" / "images.csv"
REPORTS = ROOT / "reports" / "phase0"

KINDS = ("teams", "players", "ui")
GOOGLE_ID_RE = re.compile(r"https?://lh3\.googleusercontent\.com/d/([A-Za-z0-9_-]+)")
ZIP_SUFFIX_RE = re.compile(r"__zip\d+(?=\.[^.]+$|$)")
EXT_BY_MIME = {"image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp"}

# Legacy UI images, keyed by Drive ID. Role names are the CSS classes / uses in the legacy pages:
#   .loader / .failed-loader / .banner background-image (e.g. standings/src/style.css:338,344,520);
#   placeholder = default <img> src and missing-headshot fallback (playerprofile/src/script.js:483).
UI_ROLES = {
    "17i8-h8BjwSx1Jjt9zHl9RxXokGI1pqHJ": "placeholder",
    "1Cn6a9i0OPpuA2-sUBNP_fZzWgiLWRxvv": "loader",
    "1fvlvfFDy7YqPRRB7KNLR1i-PDw_fYvvp": "failed-loader",
    "1fKUmAIuAbaPh4vhMZo0d1j-IAn5X0-lV": "banner",
}
PLACEHOLDER_ID = "17i8-h8BjwSx1Jjt9zHl9RxXokGI1pqHJ"


@dataclass(frozen=True)
class Ref:
    entity_type: str  # team | player | ui
    entity_id: str  # team Short Code | player_id (data/players.csv) | UI role
    source: str  # where the reference came from
    url: str
    drive_id: str  # "" when the URL is blank or not Google-hosted


def slug(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def read_table(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return list(csv.DictReader(fh))


def read_kv(path: Path) -> dict[str, str]:
    with path.open(encoding="utf-8-sig", newline="") as fh:
        return {r[0]: r[1] for r in csv.reader(fh) if len(r) == 2}


def drive_id(url: str) -> str:
    m = GOOGLE_ID_RE.search(url or "")
    return m.group(1) if m else ""


# ---------------------------------------------------------------- collect references
def collect_refs() -> tuple[list[Ref], list[str]]:
    """Primary references (one per entity) plus consistency problems between duplicate sources."""
    refs: list[Ref] = []
    problems: list[str] = []

    teams = read_table(DRIVE / "indexes" / "DATA_Team_Index - Index.csv")
    team_logo = {}
    for r in teams:
        code = r["Short Code"]
        team_logo[code] = r["Logo"]
        refs.append(Ref("team", code, "Team_Index Logo", r["Logo"], drive_id(r["Logo"])))
    for stats in sorted((DRIVE / "teams").glob("* - Stats.csv")):
        kv = read_kv(stats)
        code = kv.get("shortcode", "")
        if drive_id(kv.get("logo", "")) != drive_id(team_logo.get(code, "")):
            problems.append(f"{stats.name}: logo differs from Team_Index for {code!r}")

    players = read_table(DRIVE / "indexes" / "DATA_Player_Index - Index.csv")
    # Phase 2b: key player images by player_id (data/players.csv, built from the same Player_Index names).
    player_id = {p["full_name"]: p["player_id"] for p in read_table(ROOT / "data" / "players.csv")}
    headshot = {}
    for r in players:
        headshot[r["Name"]] = r["Headshot"]
        refs.append(
            Ref("player", player_id[r["Name"]], "Player_Index Headshot", r["Headshot"], drive_id(r["Headshot"]))
        )
    for stats in sorted((DRIVE / "players-sample").glob("* - Stats.csv")):
        kv = read_kv(stats)
        name = kv.get("name", "")
        if drive_id(kv.get("headshot", "")) != drive_id(headshot.get(name, "")):
            problems.append(f"{stats.name}: headshot differs from Player_Index for {name!r}")

    # Legacy pages: every Google-hosted ID must be a known UI role (or a team/player image).
    known = {r.drive_id for r in refs}
    seen_ui: set[str] = set()
    for f in sorted(LEGACY.glob("*/src/*")):
        for did in GOOGLE_ID_RE.findall(f.read_text(encoding="utf-8", errors="replace")):
            if did in UI_ROLES:
                seen_ui.add(did)
            elif did not in known:
                problems.append(f"{f.relative_to(RAW).as_posix()}: image {did} has no known role")
    for did in sorted(seen_ui, key=lambda d: UI_ROLES[d]):
        url = f"https://lh3.googleusercontent.com/d/{did}"
        refs.append(Ref("ui", UI_ROLES[did], "legacy codepen", url, did))
    for did, role in UI_ROLES.items():
        if did not in seen_ui:
            problems.append(f"UI image {role} ({did}) is no longer referenced by any legacy page")
    return refs, problems


# ---------------------------------------------------------------- resolve Drive ID -> local file
def local_files() -> dict[str, list[Path]]:
    """Local image files grouped by drive_folder ('' = root)."""
    out: dict[str, list[Path]] = defaultdict(list)
    for f in sorted(IMAGES.rglob("*")):
        if f.is_file() and f.name not in ("desktop.ini", "manifest.csv", "README.md"):
            out["" if f.parent == IMAGES else f.parent.name].append(f)
    return out


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def resolve(row: dict[str, str], files: dict[str, list[Path]]) -> tuple[Path | None, str]:
    """Return (local file, "") or (None, reason)."""
    folder, name, size = row["drive_folder"], row["filename"], int(row["size_bytes"])
    mode = row["name_collision"]
    pool = files.get(folder, [])
    if not mode:
        hits = [f for f in pool if f.name == name and f.stat().st_size == size]
        return (hits[0], "") if len(hits) == 1 else (None, f"no local file {folder}/{name} with {size} bytes")
    hits = [f for f in pool if ZIP_SUFFIX_RE.sub("", f.name) == name and f.stat().st_size == size]
    if not hits:
        return None, f"no local file with stem {folder}/{name} and {size} bytes"
    if mode == "match_by_size":
        if len(hits) == 1:
            return hits[0], ""
        return None, f"{len(hits)} local files share stem {name} and {size} bytes (expected 1)"
    if mode == "same_size_verify_hash":
        digests = {sha256(f) for f in hits}
        if len(digests) == 1:
            return hits[0], ""
        return None, f"{len(hits)} same-name same-size copies of {name} differ in content; cannot tell which is this ID"
    return None, f"unknown name_collision value {mode!r}"


# ---------------------------------------------------------------- main
def main() -> int:
    refs, problems = collect_refs()
    manifest = {r["drive_id"]: r for r in read_table(IMAGES / "manifest.csv")}
    files = local_files()
    if not any(files.values()):
        # Raw images are gitignored; on a fresh clone there is nothing to match. Never touch the
        # committed site/assets/img/ in that case.
        print("No raw image files under data/raw/images/ (they are local-only); nothing to do.", file=sys.stderr)
        return 1

    placeholder_row = manifest.get(PLACEHOLDER_ID)
    placeholder_src, why = resolve(placeholder_row, files) if placeholder_row else (None, "not in manifest")
    if placeholder_src is None:
        print(f"FATAL: placeholder image {PLACEHOLDER_ID} unresolved: {why}", file=sys.stderr)
        return 1
    placeholder_path = f"assets/img/ui/placeholder.{EXT_BY_MIME[placeholder_row['mime_type']]}"

    kind_of = {"team": "teams", "player": "players", "ui": "ui"}
    copies: dict[Path, Path] = {}  # dest -> src
    image_rows: list[dict[str, str]] = []
    missing: list[dict[str, str]] = []

    for ref in refs:
        if not ref.url:
            reason = "no image URL"
        elif not ref.drive_id:
            reason = "not Google-hosted (leave as hotlink)"  # none today; kept for completeness
        elif ref.drive_id not in manifest:
            reason = "Drive ID has no manifest row"
        else:
            row = manifest[ref.drive_id]
            src, reason = resolve(row, files)
            ext = EXT_BY_MIME.get(row["mime_type"])
            if src is not None and ext is None:
                src, reason = None, f"unsupported mime_type {row['mime_type']}"
            if src is not None:
                rel_path = f"assets/img/{kind_of[ref.entity_type]}/{slug(ref.entity_id)}.{ext}"
                copies[ROOT / "site" / rel_path] = src
                image_rows.append(
                    {
                        "entity_type": ref.entity_type,
                        "entity_id": ref.entity_id,
                        "path": rel_path,
                        "source_drive_id": ref.drive_id,
                    }
                )
                continue
        missing.append(
            {
                "entity_type": ref.entity_type,
                "entity_id": ref.entity_id,
                "source": ref.source,
                "drive_id": ref.drive_id,
                "url": ref.url,
                "reason": reason,
            }
        )
        image_rows.append(
            {
                "entity_type": ref.entity_type,
                "entity_id": ref.entity_id,
                "path": placeholder_path,
                "source_drive_id": ref.drive_id,
            }
        )

    referenced = {r.drive_id for r in refs if r.drive_id}
    unused = [
        {k: row[k] for k in ("drive_id", "drive_folder", "filename", "mime_type", "size_bytes", "name_collision")}
        for did, row in sorted(manifest.items(), key=lambda kv: (kv[1]["drive_folder"], kv[1]["filename"], kv[0]))
        if did not in referenced
    ]

    # Publish: this script owns site/assets/img/{teams,players,ui}; remove anything it no longer writes.
    for kind in KINDS:
        d = SITE_IMG / kind
        d.mkdir(parents=True, exist_ok=True)
        for f in d.iterdir():
            if f.is_file() and f not in copies:
                f.unlink()
    for dest, src in sorted(copies.items()):
        if not dest.exists() or dest.read_bytes() != src.read_bytes():
            shutil.copyfile(src, dest)

    def write_csv(path: Path, rows: list[dict[str, str]], fields: list[str]) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("w", encoding="utf-8", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=fields, lineterminator="\n")
            w.writeheader()
            w.writerows(rows)

    image_rows.sort(key=lambda r: (r["entity_type"], r["entity_id"]))  # primary-key order (schema.md conventions)
    write_csv(IMAGES_CSV, image_rows, ["entity_type", "entity_id", "path", "source_drive_id"])
    write_csv(
        REPORTS / "missing_images.csv", missing, ["entity_type", "entity_id", "source", "drive_id", "url", "reason"]
    )
    write_csv(
        REPORTS / "unused_images.csv",
        unused,
        ["drive_id", "drive_folder", "filename", "mime_type", "size_bytes", "name_collision"],
    )

    counts = defaultdict(int)
    for r in image_rows:
        counts[r["entity_type"]] += 1
    print(f"references: {len(refs)} ({', '.join(f'{k} {v}' for k, v in sorted(counts.items()))})")
    print(f"published: {len(copies)} files under site/assets/img/; data/images.csv rows: {len(image_rows)}")
    print(f"missing (placeholder used): {len(missing)} -> reports/phase0/missing_images.csv")
    print(f"unused manifest rows: {len(unused)} -> reports/phase0/unused_images.csv")
    for p in problems:
        print(f"PROBLEM: {p}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
