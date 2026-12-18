"""Builds frontend/assets/js/data.js from data/exercises.json (single source of truth).

The frontend loads data as a classic script so the site also works when index.html
is opened straight from disk (file://), where fetch() of local JSON is blocked.

Run:  python scripts/build_data.py          # write
      python scripts/build_data.py --check  # CI: fail if data.js is stale
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "exercises.json"
OUT = ROOT / "frontend" / "assets" / "js" / "data.js"


def render() -> str:
    data = json.loads(SRC.read_text(encoding="utf-8"))
    body = json.dumps(data, ensure_ascii=False, indent=1)
    return f"/* Generated from data/exercises.json by scripts/build_data.py. Do not edit by hand. */\nwindow.WH_DATA = {body};\n"


if __name__ == "__main__":
    text = render()
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != text:
            sys.exit("frontend/assets/js/data.js is out of date: run python scripts/build_data.py")
        print("data.js is up to date")
    else:
        OUT.write_text(text, encoding="utf-8")
        print(f"wrote {OUT.relative_to(ROOT)}")
