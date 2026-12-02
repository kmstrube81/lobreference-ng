"""Unit tests for ingest/images.py matching rules (no raw images needed: uses tmp files)."""

from pathlib import Path

from ingest import images


def _write(path: Path, data: bytes) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path


def _row(name: str, size: int, mode: str = "", folder: str = "Players") -> dict[str, str]:
    return {"drive_folder": folder, "filename": name, "size_bytes": str(size), "name_collision": mode}


def test_slug():
    assert images.slug("Aaron's 499") == "aaron-s-499"
    assert images.slug("Patriots DST") == "patriots-dst"


def test_drive_id_handles_view_suffix():
    assert images.drive_id("https://lh3.googleusercontent.com/d/abc_DEF-1/view") == "abc_DEF-1"
    assert images.drive_id("") == ""


def test_exact_match_requires_size(tmp_path):
    f = _write(tmp_path / "Players" / "a.png", b"12345")
    files = {"Players": [f]}
    assert images.resolve(_row("a.png", 5), files) == (f, "")
    assert images.resolve(_row("a.png", 6), files)[0] is None


def test_match_by_size_uses_stem_without_zip_suffix(tmp_path):
    a = _write(tmp_path / "Players" / "i.png", b"aaa")
    b = _write(tmp_path / "Players" / "i__zip1.png", b"bbbbb")
    files = {"Players": [a, b]}
    assert images.resolve(_row("i.png", 5, "match_by_size"), files) == (b, "")
    assert images.resolve(_row("i.png", 3, "match_by_size"), files) == (a, "")


def test_same_size_hash_identical_resolves_different_fails(tmp_path):
    a = _write(tmp_path / "Players" / "x.png", b"same")
    b = _write(tmp_path / "Players" / "x__zip1.png", b"same")
    assert images.resolve(_row("x.png", 4, "same_size_verify_hash"), {"Players": [a, b]})[0] is not None
    c = _write(tmp_path / "Players" / "x__zip2.png", b"diff")
    src, why = images.resolve(_row("x.png", 4, "same_size_verify_hash"), {"Players": [a, c]})
    assert src is None and "differ" in why
