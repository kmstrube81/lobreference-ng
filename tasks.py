"""Project task runner (stdlib only). The Makefile delegates here so every OS runs the same commands.

Usage: python tasks.py <task>      (or `make <task>` where make is available)

  install   pip install the runtime + dev dependencies from pyproject.toml
  lint      ruff check + ruff format --check
  test      pytest
  validate  data validation: raw manifest is current, master CSVs pass docs/decisions.md §5
  check     lint + test + validate (all run; fails if any fails). Run before finishing every task.
  build     CSV -> SQLite -> dist/data/*.json (Phase 3a)
  serve     local preview on http://localhost:8000 (dist/ if built, else site/)
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PY = sys.executable


def run(*args: str) -> int:
    print(f"$ {' '.join(args)}", flush=True)
    return subprocess.call(list(args), cwd=ROOT)


def install() -> int:
    return run(PY, "-m", "pip", "install", ".[dev]")


def lint() -> int:
    return run(PY, "-m", "ruff", "check", ".") or run(PY, "-m", "ruff", "format", "--check", ".")


def test() -> int:
    return run(PY, "-m", "pytest")


def validate() -> int:
    return run(PY, "ingest/raw_manifest.py", "--check") or run(PY, "-m", "ingest.validate")


def check() -> int:
    results = {name: fn() for name, fn in (("lint", lint), ("test", test), ("validate", validate))}
    failed = [name for name, rc in results.items() if rc]
    print("check: " + ("FAILED: " + ", ".join(failed) if failed else "all passed"))
    return 1 if failed else 0


def build() -> int:
    return run(PY, "-m", "build.build")


def serve() -> int:
    root = ROOT / "dist" if (ROOT / "dist").is_dir() else ROOT / "site"
    return run(PY, "-m", "http.server", "8000", "--directory", str(root))


TASKS = {f.__name__: f for f in (install, lint, test, validate, check, build, serve)}


def main() -> int:
    if len(sys.argv) != 2 or sys.argv[1] not in TASKS:
        print(__doc__)
        return 2
    return TASKS[sys.argv[1]]()


if __name__ == "__main__":
    sys.exit(main())
