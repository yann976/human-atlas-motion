"""Rebuild in isolation from DBCLS data. Never read the shipped model package."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
from shutil import copyfile
from subprocess import run
from urllib.parse import quote
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SOURCE = ROOT / "work/sources"
OUTPUT = ROOT / "work/rebuilt"
ARCHIVE = "https://dbarchive.biosciencedbc.jp/data/bodyparts3d/"
MIRROR = ("https://media.githubusercontent.com/media/olivercase/body_parts_3d_api/"
          "fd527e6f4daf732fd814314d9257df5877b844bc/meshes/")
BASE = "isa_BP3D_4.0_obj_99.zip"
BASE_HASH = "ac7d9ab0b3d75b4c75445f0f39e3782f309bbb321d2191f449773107ae504793"
MUSCLE = "BodyParts3D_3.0_obj_99.zip"
SUPPLEMENTS = json.loads((HERE / "supplements.json").read_text())
BASELINE = json.loads((HERE / "baseline.json").read_text())


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def check(path, expected):
    if digest(path) != expected:
        raise ValueError(f"SHA-256 mismatch: {path}")


def obtain(path, url, offline):
    if path.exists():
        return
    if offline:
        raise FileNotFoundError(path)
    tmp = path.with_suffix(path.suffix + ".partial")
    run(["curl", "-fLsS", "--retry", "3", "--connect-timeout", "30",
         "--continue-at", "-", "-o", tmp, url], check=True)
    tmp.replace(path)


def prepare(offline):
    for version in ("3.0", "4.0", "4.3"):
        (SOURCE / version).mkdir(parents=True, exist_ok=True)
    base = SOURCE / BASE
    obtain(base, ARCHIVE + "LATEST/" + BASE, offline)
    check(base, BASE_HASH)
    with ZipFile(base) as archive:
        for entry in archive.namelist():
            if entry.endswith(".obj"):
                (SOURCE / "4.0" / Path(entry).name).write_bytes(archive.read(entry))

    for name, expected in SUPPLEMENTS.items():
        path = SOURCE / name
        if name.startswith("3.0/"):
            if not path.exists():
                obtain(SOURCE / MUSCLE, ARCHIVE + "20110915/" + MUSCLE, offline)
                with ZipFile(SOURCE / MUSCLE) as archive:
                    path.write_bytes(archive.read(f"{Path(MUSCLE).stem}/{path.name}"))
        elif name.startswith("4.3/"):
            obtain(path, MIRROR + quote(path.name), offline)
        else:
            directory = "20110915/" if name == "parts_list_e.txt" else "LATEST/"
            obtain(path, ARCHIVE + directory + name, offline)
        check(path, expected)


def package():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    run(["node", HERE / "build.mjs", SOURCE, OUTPUT], check=True)
    manifest = OUTPUT / "atlas.json"
    data = json.loads(manifest.read_text(encoding="utf8"))
    for chunk in data["chunks"]:
        raw = OUTPUT / Path(chunk["url"]).name
        gz = OUTPUT / Path(chunk["gzip"]).name
        # Preserve the original gzip headers as well as the actual mesh bytes.
        if raw.name != "muscles-3.bin":
            encoded = bytearray(gzip.compress(raw.read_bytes(), compresslevel=9, mtime=0))
            encoded[9] = 19 if raw.name.startswith("body-") else 255
            gz.write_bytes(encoded)
        chunk["gzipBytes"] = gz.stat().st_size
    manifest.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    actual = {p.name for p in OUTPUT.iterdir()}
    if actual != BASELINE.keys():
        raise ValueError(f"Unexpected output set: {actual ^ BASELINE.keys()}")
    for file, expected in BASELINE.items():
        check(OUTPUT / file, expected)
    print(f"{len(data['parts'])} meshes, {len(data['concepts'])} concepts: "
          f"all {len(BASELINE)} files match 51fecc1 byte for byte.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true", help="Use only cached primary data")
    parser.add_argument("--install", action="store_true", help="Install only after all hashes match")
    args = parser.parse_args()
    prepare(args.offline)
    package()
    if args.install:
        target = ROOT / "public/models"
        target.mkdir(parents=True, exist_ok=True)
        for file in BASELINE:
            copyfile(OUTPUT / file, target / file)
