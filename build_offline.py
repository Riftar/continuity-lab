"""Bundle the sample PNGs so a local browser can read their pixels from file URLs."""
import argparse
import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
target = ROOT / "assets" / "offline-images.js"


def build():
    encoded = {}
    for image in sorted((ROOT / "assets").glob("*.png")):
        data = base64.b64encode(image.read_bytes()).decode("ascii")
        encoded[image.relative_to(ROOT).as_posix()] = "data:image/png;base64," + data
    return ("const OFFLINE_IMAGES = " + json.dumps(encoded, separators=(",", ":")) + ";\n").encode("ascii")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = build()
    if args.check:
        if not target.exists() or target.read_bytes() != data:
            parser.exit(1, "Run python3 build_offline.py to refresh the bundle.\n")
    else:
        target.write_bytes(data)
