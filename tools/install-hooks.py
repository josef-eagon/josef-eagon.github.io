#!/usr/bin/env python3
"""Install the local privacy hooks. Hooks in .git/hooks are not committed."""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
MARKER = "# Installed by tools/install-hooks.py"
HOOKS = {
    "pre-commit": "--staged",
    "commit-msg": '--message-file "$1"',
    "pre-push": "--pre-push",
}


def git(*args):
    return subprocess.run(["git", "-C", str(SITE), *args], text=True,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE)


def content(args):
    return f"""#!/bin/sh
{MARKER}
set -eu
root=$(git rev-parse --show-toplevel)
cd "$root"
exec python3 "$root/tools/privacy-check.py" {args}
"""


def hooks_dir() -> Path:
    custom = git("config", "--get", "core.hooksPath")
    if custom.returncode == 0 and custom.stdout.strip():
        raise SystemExit("core.hooksPath is set. Unset it or install the privacy hooks there manually.")
    result = git("rev-parse", "--git-path", "hooks")
    if result.returncode:
        raise SystemExit("Could not locate the Git hooks folder.")
    path = Path(result.stdout.strip())
    return path if path.is_absolute() else SITE / path


def installed() -> bool:
    directory = hooks_dir()
    return all(
        (directory / name).is_file()
        and os.access(directory / name, os.X_OK)
        and (directory / name).read_text() == content(args)
        for name, args in HOOKS.items()
    )


def install():
    directory = hooks_dir()
    directory.mkdir(parents=True, exist_ok=True)
    for name in HOOKS:
        path = directory / name
        if path.is_symlink() or (path.exists() and MARKER not in path.read_text(errors="replace")):
            raise SystemExit(f"Not replacing an existing hook: {path}")
    for name, args in HOOKS.items():
        path = directory / name
        path.write_text(content(args))
        path.chmod(0o755)
    print("Installed privacy hooks: pre-commit, commit-msg, pre-push.")


if __name__ == "__main__":
    if sys.argv[1:] == ["--check"]:
        sys.exit(0 if installed() else 1)
    install()
