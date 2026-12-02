"""Bundle sample images and sequence labels for use from local file URLs."""
import argparse
import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
target = ROOT / "assets" / "offline-images.js"
sequence_dir = ROOT / "assets" / "sequences"


def image_urls(images, mime):
    encoded = {}
    for image in sorted(images):
        data = base64.b64encode(image.read_bytes()).decode("ascii")
        encoded[image.relative_to(ROOT).as_posix()] = f"data:{mime};base64," + data
    return encoded


def declaration(name, value):
    return (f"const {name} = " + json.dumps(value, separators=(",", ":")) + ";\n").encode("ascii")


def build():
    sample_urls = image_urls((ROOT / "assets").glob("*.png"), "image/png")
    sequence_urls = image_urls(sequence_dir.glob("*.jpg"), "image/jpeg")
    labels = json.loads((sequence_dir / "labels.json").read_text(encoding="utf-8"))
    return {
        target: declaration("OFFLINE_IMAGES", sample_urls),
        sequence_dir / "offline.js": declaration("SEQUENCE_IMAGES", sequence_urls)
        + declaration("STORY_SEQUENCE_LABELS", labels),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    for path, data in build().items():
        if args.check:
            if not path.exists() or path.read_bytes() != data:
                parser.exit(1, f"Run python3 build_offline.py to refresh {path.relative_to(ROOT)}.\n")
        else:
            path.write_bytes(data)
