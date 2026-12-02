"""data/raw/MANIFEST.md and gid_map.csv are generated; they must match a fresh render."""

from ingest import raw_manifest


def test_generated_files_are_current():
    for path, text in raw_manifest.render().items():
        assert path.read_text(encoding="utf-8") == text, f"{path.name} is stale: run python ingest/raw_manifest.py"


def test_every_audit_tab_maps_to_a_csv():
    rows, problems = raw_manifest.gid_rows()
    assert problems == []
    assert all(r["csv"] for r in rows)


def test_fmt_years_reports_gaps_unless_suppressed():
    assert raw_manifest.fmt_years({2011, 2013}) == "2011–2013 (missing 2012)"
    assert raw_manifest.fmt_years({2011, 2013}, show_gaps=False) == "2011–2013"
    assert raw_manifest.fmt_years(set()) == "—"
