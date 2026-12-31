#!/usr/bin/env python3
"""Restore the verified, owner-held MGH reference ZIP locally. No downloads."""
import argparse, hashlib, shutil, stat, tempfile, zipfile
from pathlib import Path, PurePosixPath

EXPECTED = "41e8ce88cda7639f271d3781eb0963341116d9d8837c3a0970d0e1e56f1831b5"
ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / "game"

def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

def restore(archive):
    if DEST.exists():
        raise SystemExit("game/ already exists; preserve or rename it before restoring.")
    if digest(archive) != EXPECTED:
        raise SystemExit("Source ZIP SHA-256 mismatch. Restore the exact verified archive.")
    with zipfile.ZipFile(archive) as z, tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        paths = [PurePosixPath(i.filename) for i in z.infolist() if not i.is_dir()]
        if len(paths) != 1951 or len(set(paths)) != len(paths):
            raise SystemExit("Unexpected file count or duplicate paths.")
        top = {p.parts[0] for p in paths}
        if len(top) != 1 or any(len(p.parts) < 2 for p in paths):
            raise SystemExit("Unexpected source layout.")
        stage = Path(tmp) / "game"
        stage.mkdir()
        for item in z.infolist():
            p = PurePosixPath(item.filename)
            if p.is_absolute() or ".." in p.parts or "\\" in item.filename or any(":" in s for s in p.parts):
                raise SystemExit("Unsafe archive path.")
            if stat.S_ISLNK(item.external_attr >> 16):
                raise SystemExit("Unexpected symlink.")
            if item.is_dir():
                continue
            target = stage.joinpath(*p.parts[1:])
            target.parent.mkdir(parents=True, exist_ok=True)
            with z.open(item) as src, target.open("xb") as dst:
                shutil.copyfileobj(src, dst)
        if not (stage / "index.html").is_file():
            raise SystemExit("Missing game entry point.")
        stage.rename(DEST)
    print("PASS: exact source ZIP restored to game/. It remains ignored by Git.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    restore(parser.parse_args().archive.resolve())
