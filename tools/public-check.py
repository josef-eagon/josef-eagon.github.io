#!/usr/bin/env python3
"""Generic CI check. Uses no private list and never prints the detected digits."""
from __future__ import annotations

import html
import os
import re
import sys
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "_site")
BINARY = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".ico", ".mp4", ".webm",
          ".mov", ".mp3", ".ogg", ".wav", ".woff", ".woff2", ".ttf", ".otf"}
DIGITS = re.compile(r"[0-9]{8,}")


def main() -> int:
    directory = ROOT / "collectibles"
    if not directory.is_dir():
        print("Public check failed: the published collectibles folder is missing.", file=sys.stderr)
        return 1
    failures = 0
    checked = 0
    for current, dirs, files in os.walk(directory):
        for name in files:
            path = Path(current) / name
            rel = path.relative_to(ROOT).as_posix()
            safe = DIGITS.sub("[long number]", rel)
            if DIGITS.search(rel):
                failures += 1
                print(f"Public check failed: long number in filename {safe}", file=sys.stderr)
            if path.suffix.lower() in BINARY:
                continue
            try:
                if path.is_symlink():
                    raise OSError("symbolic link")
                text = path.read_text(encoding="utf-8")
            except (OSError, UnicodeError):
                failures += 1
                print(f"Public check failed: could not read {safe} as text.", file=sys.stderr)
                continue
            checked += 1
            decoded = html.unescape(unquote(text))
            lines = [i for i, line in enumerate(text.splitlines(), 1) if DIGITS.search(line)]
            if lines or DIGITS.search(decoded):
                failures += 1
                where = f" line {lines[0]}" if lines else ""
                print(f"Public check failed: run of 8 or more digits in {safe}{where}.", file=sys.stderr)
    if failures:
        return 1
    print(f"Public check passed ({checked} Collectibles text files).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
