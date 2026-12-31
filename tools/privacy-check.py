#!/usr/bin/env python3
"""Local privacy checks. The private values are read from outside this repository."""
from __future__ import annotations

import argparse
import html
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote

SITE = Path(__file__).resolve().parent.parent
DEFAULT_DIR = "/workspace/portfolio-site/incoming-cards"
PRIVATE_FILES = ("cert-map.txt", "psa-certs.json", "private-strings.txt")


class CheckError(Exception):
    pass


def git(*args: str, input: bytes | None = None) -> bytes:
    result = subprocess.run(
        ["git", "-C", str(SITE), *args], input=input,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    if result.returncode:
        raise CheckError(f"Git command failed: git {args[0]}")
    return result.stdout


def load_private() -> list[bytes]:
    directory = Path(os.environ.get("SITE_PRIVACY_DIR", DEFAULT_DIR)).expanduser()
    try:
        directory = directory.resolve(strict=True)
        if directory == SITE or SITE in directory.parents:
            raise CheckError("The private list must be outside the repository.")
        texts = {}
        for name in PRIVATE_FILES:
            path = directory / name
            actual = path.resolve(strict=True)
            if actual == SITE or SITE in actual.parents:
                raise CheckError("The private list must be outside the repository.")
            texts[name] = path.read_text(encoding="utf-8")
        json.loads(texts["psa-certs.json"])
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        raise CheckError(
            "Could not read the private list outside the repository "
            f"({type(exc).__name__}). Nothing may be committed or published until it is available."
        ) from None

    numbers = set()
    for name in ("cert-map.txt", "psa-certs.json"):
        numbers.update(re.findall(r"(?<![0-9])[0-9]{7,10}(?![0-9])", texts[name]))
    strings = {
        line.strip() for line in texts["private-strings.txt"].splitlines()
        if line.strip() and not line.lstrip().startswith("#")
    }
    if not numbers or not strings:
        raise CheckError("The private list is empty or incomplete. Stopping.")
    return sorted({v.lower().encode("utf-8") for v in numbers | strings})


class Scanner:
    def __init__(self):
        self.values = load_private()
        self.pattern = re.compile(b"|".join(re.escape(v) for v in self.values))
        self.failures = 0

    def matches(self, data: bytes) -> bool:
        lower = data.lower()
        if self.pattern.search(lower):
            return True
        # Also catch values written as HTML entities or URL-encoded text.
        text = data.decode("utf-8", errors="ignore")
        if "&" in text or "%" in text:
            decoded = html.unescape(unquote(text)).encode("utf-8", errors="ignore").lower()
            if decoded != lower and self.pattern.search(decoded):
                return True
        # UTF-16 text (for example, some exported documents).
        if b"\0" in data:
            for encoding in ("utf-16-le", "utf-16-be"):
                decoded16 = data.decode(encoding, errors="ignore").encode("utf-8", errors="ignore").lower()
                if self.pattern.search(decoded16):
                    return True
        return False

    def safe(self, text: str) -> str:
        # Never repeat a private value in an error message.
        out = text
        for value in self.values:
            out = re.sub(re.escape(value.decode("utf-8")), "[private]", out, flags=re.IGNORECASE)
        return out

    def check(self, label: str, data: bytes):
        if self.matches(data):
            self.failures += 1
            print(f"Privacy check failed: private value found in {self.safe(label)}.", file=sys.stderr)

    def check_file(self, context: str, name: str, data: bytes | None = None):
        encoded = os.fsencode(name)
        label = self.safe(name)
        if self.matches(encoded):
            self.failures += 1
            print(f"Privacy check failed: private value found in a filename ({context}).", file=sys.stderr)
            label = "[private filename]"
        if data is not None:
            self.check(f"{context}: {label}", data)

    def result(self) -> int:
        if self.failures:
            print(f"Privacy check blocked this change ({self.failures} problem(s)).", file=sys.stderr)
            return 1
        print("Privacy check passed.")
        return 0


def blobs(ids: list[str]) -> dict[str, bytes]:
    unique = list(dict.fromkeys(ids))
    if not unique:
        return {}
    raw = git("cat-file", "--batch", input=("\n".join(unique) + "\n").encode())
    out = {}
    pos = 0
    for oid in unique:
        end = raw.index(b"\n", pos)
        header = raw[pos:end].split()
        if len(header) != 3 or header[1] == b"missing":
            raise CheckError("Could not read a Git object.")
        size = int(header[2])
        start = end + 1
        out[oid] = raw[start:start + size]
        pos = start + size + 1
    return out


def index_entries() -> list[tuple[str, str]]:
    entries = []
    for record in git("ls-files", "--stage", "-z").split(b"\0"):
        if not record:
            continue
        meta, name = record.split(b"\t", 1)
        mode, oid, stage = meta.decode().split()
        if stage != "0":
            raise CheckError("There are unresolved merge conflicts.")
        if mode == "160000":
            raise CheckError("Submodules cannot be checked for private values.")
        entries.append((os.fsdecode(name), oid))
    return entries


def scan_entries(scanner: Scanner, context: str, entries: list[tuple[str, str]], seen=None):
    todo = []
    for name, oid in entries:
        key = (name, oid)
        if seen is not None:
            if key in seen:
                continue
            seen.add(key)
        todo.append((name, oid))
    data = blobs([oid for _, oid in todo])
    for name, oid in todo:
        scanner.check_file(context, name, data[oid])


def scan_staged(scanner: Scanner, whole_index: bool = False):
    entries = index_entries()
    if not whole_index:
        changed = {
            os.fsdecode(x) for x in git(
                "diff", "--cached", "--name-only", "--no-renames", "-z"
            ).split(b"\0") if x
        }
        entries = [(n, o) for n, o in entries if n in changed]
    scan_entries(scanner, "staged file", entries)


def scan_directory(scanner: Scanner, directory: Path):
    if not directory.is_dir():
        raise CheckError(f"Folder to scan does not exist: {directory.name}")
    for current, dirs, files in os.walk(directory, followlinks=False):
        for name in dirs + files:
            path = Path(current) / name
            if path.is_symlink():
                raise CheckError("Cannot scan a symbolic link in the published files.")
        for name in files:
            path = Path(current) / name
            scanner.check_file("published file", path.relative_to(directory).as_posix(), path.read_bytes())


def commits_to_check(base: str | None, head: str = "HEAD") -> list[str]:
    if base:
        return git("rev-list", head, "--not", base).decode().split()
    return git("rev-list", head, "--not", "--remotes=origin").decode().split()


def scan_commits(scanner: Scanner, commits: list[str]):
    seen = set()
    for commit in commits:
        # Every version in the outgoing history becomes public, so scan each one.
        message = git("cat-file", "commit", commit).split(b"\n\n", 1)[1]
        scanner.check(f"commit message ({commit[:7]})", message)
        entries = []
        for record in git("ls-tree", "-r", "-z", commit).split(b"\0"):
            if not record:
                continue
            meta, name = record.split(b"\t", 1)
            mode, kind, oid = meta.decode().split()
            if kind != "blob":
                raise CheckError("A commit contains an object that cannot be checked.")
            entries.append((os.fsdecode(name), oid))
        scan_entries(scanner, f"commit {commit[:7]}", entries, seen)


def scan_pre_push(scanner: Scanner):
    zero_pattern = re.compile(r"0+")
    for line in sys.stdin:
        fields = line.split()
        if len(fields) != 4:
            raise CheckError("Could not read the push information.")
        local_ref, local_oid, remote_ref, remote_oid = fields
        scanner.check("branch name", os.fsencode(local_ref + "\n" + remote_ref))
        if zero_pattern.fullmatch(local_oid):
            continue
        if zero_pattern.fullmatch(remote_oid):
            commits = commits_to_check(None, local_oid)
        else:
            # The remote object may not exist locally; fail rather than skip it.
            commits = commits_to_check(remote_oid, local_oid)
        # Annotated tags also carry a message.
        kind = git("cat-file", "-t", local_oid).decode().strip()
        if kind == "tag":
            scanner.check("tag", git("cat-file", "tag", local_oid))
            raise CheckError("The privacy hook supports pushing branches, not tags.")
        scan_commits(scanner, commits)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--staged", action="store_true", help="check staged changes")
    parser.add_argument("--all", action="store_true", help="check every file in the Git index")
    parser.add_argument("--message-file", type=Path, help="check a commit message")
    parser.add_argument("--site", type=Path, help="check an assembled site folder")
    parser.add_argument("--commits", action="store_true", help="check commits not yet pushed to origin")
    parser.add_argument("--commit", help="check one commit")
    parser.add_argument("--pre-push", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    try:
        scanner = Scanner()
        default = not any([
            args.staged, args.all, args.message_file, args.site,
            args.commits, args.commit, args.pre_push,
        ])
        if args.staged or default:
            scan_staged(scanner)
        if args.all:
            scan_staged(scanner, whole_index=True)
        if args.message_file:
            scanner.check("commit message", args.message_file.read_bytes())
        if args.site:
            scan_directory(scanner, args.site)
        if args.commits:
            scan_commits(scanner, commits_to_check(None))
        if args.commit:
            oid = git("rev-parse", "--verify", args.commit + "^{commit}").decode().strip()
            scan_commits(scanner, [oid])
        if args.pre_push:
            scan_pre_push(scanner)
        return scanner.result()
    except (CheckError, OSError, ValueError) as exc:
        print(f"Privacy check failed: {exc if isinstance(exc, CheckError) else type(exc).__name__}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
