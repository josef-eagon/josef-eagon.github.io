#!/usr/bin/env python3
"""Copy the public part of the built site into _site/. Run python3 build.py first."""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path, PurePosixPath

SITE = Path(__file__).resolve().parent.parent

# Top-level folders and files that are only for building or maintaining the site.
EXCLUDED_ROOT = {
    ".git", ".github", "_site", "fables", "tools", "tests",
    "incoming-cards", "incoming-photos", "build.py",
}
EXCLUDED_DIRS = {"__pycache__", "node_modules", ".git", ".github"}
SOURCE_DIRS = {"photos/cards", "collectibles/pokemon/graded"}
GENERATED_DIRS = ("stories/",)
GENERATED_FILES = {
    "photos/index.html", "collectibles/index.html",
    "collectibles/pokemon/index.html", "contact/index.html", "apps/index.html",
}


def fail(message: str):
    raise SystemExit(f"Assemble failed: {message}")


def inside_app(rel: str) -> bool:
    parts = PurePosixPath(rel).parts
    return len(parts) >= 2 and parts[0] == "apps" and (
        len(parts) > 2 or (SITE / parts[0] / parts[1]).is_dir()
    )


def excluded(rel: str, is_dir: bool = False) -> bool:
    path = PurePosixPath(rel)
    parts = path.parts
    name = path.name
    if parts[0] in EXCLUDED_ROOT:
        return True
    if rel == ".nojekyll":
        return False
    if name.startswith(".") or name in EXCLUDED_DIRS:
        return True
    if rel in SOURCE_DIRS:
        return True
    if name.endswith(("~", ".pyc", ".pyo", ".swp", ".swo")) or name in {"Thumbs.db", "desktop.ini"}:
        return True
    if is_dir:
        return False
    # The complete app folders were already public, including their READMEs
    # and font/library license files. Keep those, and include future apps too.
    if inside_app(rel):
        return False
    lower = name.lower()
    if path.suffix.lower() == ".txt":
        return True
    if lower == "readme" or lower.startswith("readme."):
        return True
    return False


def git_ignored() -> set[str]:
    """Files Git deliberately ignores, other than pages made by build.py."""
    try:
        result = subprocess.run(
            ["git", "-C", str(SITE), "ls-files", "-z", "--others", "--ignored", "--exclude-standard"],
            check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        )
    except (OSError, subprocess.CalledProcessError):
        fail("could not read the list of ignored files from Git.")
    return {os.fsdecode(x) for x in result.stdout.split(b"\0") if x}


def assemble(output: Path | None = None) -> Path:
    output = output or SITE / "_site"
    if output.is_symlink():
        fail("the output folder is a symbolic link.")
    output = output.absolute()
    resolved = output.resolve()
    if resolved != (SITE / "_site").resolve():
        # A different output folder is allowed only outside the repository,
        # and only if it is empty or was created by a previous assembly.
        if resolved == SITE or SITE in resolved.parents or resolved in SITE.parents:
            fail("choose _site/ or a separate output folder outside the repository.")
        if output.exists():
            fail("the alternate output folder already exists; choose a new one.")
    elif output.exists():
        if not output.is_dir():
            fail("_site exists and is not a folder.")
        shutil.rmtree(output)

    ignored = git_ignored()
    output.mkdir(parents=True)
    count = 0
    for current, dirs, files in os.walk(SITE, followlinks=False):
        current_path = Path(current)
        rel_dir = current_path.relative_to(SITE)
        kept = []
        for d in sorted(dirs):
            rel = (rel_dir / d).as_posix()
            if excluded(rel, is_dir=True):
                continue
            if (current_path / d).is_symlink():
                fail(f"symbolic links are not published: {rel}")
            kept.append(d)
        dirs[:] = kept
        for f in sorted(files):
            rel = (rel_dir / f).as_posix()
            if excluded(rel):
                continue
            generated = rel in GENERATED_FILES or rel.startswith(GENERATED_DIRS)
            if rel in ignored and not generated:
                continue
            src = current_path / f
            if src.is_symlink() or not src.is_file():
                fail(f"unsupported file (symbolic link or special file): {rel}")
            dest = output / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dest)
            count += 1
    print(f"Assembled {count} public files in {output.name}/.")
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="write to a new folder outside the repository (for comparisons)")
    args = parser.parse_args()
    assemble(args.output)
