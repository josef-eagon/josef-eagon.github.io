#!/usr/bin/env python3
"""Build, check and publish the site. Run only when publishing has been approved."""
from __future__ import annotations

import argparse
import fcntl
import functools
import http.server
import json
import re
import socketserver
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
SITE = TOOLS.parent
sys.dont_write_bytecode = True
sys.stdout.reconfigure(line_buffering=True)
sys.path.insert(0, str(TOOLS))

import importlib.util

def module(name, filename):
    spec = importlib.util.spec_from_file_location(name, TOOLS / filename)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

PAGES = [
    "/", "/stories/", "/apps/", "/apps/fable-quest/", "/apps/formula-visualizer/",
    "/collectibles/pokemon/", "/photos/", "/contact/",
]
pc = module("privacy_check", "privacy-check.py")
asm = module("assemble", "assemble.py")
hooks = module("install_hooks", "install-hooks.py")


def stop(message):
    raise SystemExit(f"Publish stopped: {message}")


def run(cmd, check=True, capture=False):
    result = subprocess.run(
        cmd, cwd=SITE, text=True,
        stdout=subprocess.PIPE if capture else None,
        stderr=subprocess.PIPE if capture else None,
    )
    if check and result.returncode:
        detail = ""
        if capture and result.stderr:
            detail = "\n" + result.stderr.strip()
        stop(f"command failed: {' '.join(cmd[:3])}{detail}")
    return result


def git(*args, check=True):
    return run(["git", *args], check=check, capture=True).stdout.strip()


def repository() -> str:
    url = git("remote", "get-url", "origin")
    match = re.search(r"github\.com[:/]([^/]+/[^/]+?)(?:\.git)?/?$", url)
    if not match:
        stop("origin is not a GitHub repository.")
    return match.group(1)


def runs(repo: str, sha: str) -> list[dict]:
    result = run([
        "gh", "run", "list", "--repo", repo, "--workflow", "deploy.yml",
        "--commit", sha, "--limit", "10",
        "--json", "databaseId,status,conclusion,url,headSha,event",
    ], capture=True)
    return json.loads(result.stdout)


def show(run_info):
    state = run_info["status"]
    if run_info.get("conclusion"):
        state += f" ({run_info['conclusion']})"
    print(f"Actions run: {run_info['databaseId']} — {state}")
    print(run_info["url"])


def status(commit: str | None):
    repo = repository()
    sha = git("rev-parse", "--verify", (commit or "HEAD") + "^{commit}")
    found = runs(repo, sha)
    if not found:
        print(f"No Actions run found for commit {sha[:7]}.")
        return 1
    show(found[0])
    return 0


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    def server_bind(self):
        # Avoid a reverse DNS lookup, which can be slow on some machines.
        socketserver.TCPServer.server_bind(self)
        self.server_name = "localhost"
        self.server_port = self.server_address[1]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def smoke_check(directory: Path):
    handler = functools.partial(QuietHandler, directory=str(directory))
    while True:
        server = Server(("127.0.0.1", 0), handler)
        if server.server_address[1] != 8791:
            break
        server.server_close()
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    failures = []
    try:
        port = server.server_address[1]
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
        for page in PAGES:
            try:
                with opener.open(f"http://127.0.0.1:{port}{page}", timeout=10) as response:
                    code = response.status
                    body = response.read()
                local = directory / page.lstrip("/") / "index.html"
                if code != 200 or not local.is_file() or body != local.read_bytes():
                    failures.append(f"{page}: unexpected response ({code})")
                else:
                    print(f"  200 {page}")
            except (OSError, urllib.error.URLError) as exc:
                failures.append(f"{page}: {exc}")
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
    if failures:
        stop("local smoke check failed:\n" + "\n".join(failures))


def privacy(*args):
    run([sys.executable, "-B", str(TOOLS / "privacy-check.py"), *args])


def sync_remote():
    git("fetch", "--quiet", "origin", "main")
    counts = git("rev-list", "--left-right", "--count", "HEAD...origin/main").split()
    ahead, behind = map(int, counts)
    if ahead or behind:
        stop(
            f"local main and GitHub main differ ({ahead} local commit(s) ahead, {behind} behind). "
            "Resolve that before publishing; this script never force-pushes."
        )


def finish_push(repo: str):
    privacy("--all", "--commits")
    sha = git("rev-parse", "HEAD")
    run(["git", "push", "origin", "HEAD:refs/heads/main"])
    print(f"Pushed {sha[:7]}.")
    # GitHub may need a moment to register the run. This only looks for its id;
    # it does not wait for the deployment itself.
    for attempt in range(5):
        try:
            found = runs(repo, sha)
        except SystemExit:
            found = []
        if found:
            show(found[0])
            print("Check again later with: tools/publish.sh status")
            return
        if attempt < 4:
            time.sleep(2)
    print("Pushed successfully, but the Actions run id is not available yet.")
    print("Check again later with: tools/publish.sh status")


def publish(args):
    try:
        scanner = pc.Scanner()
    except pc.CheckError as exc:
        stop(str(exc))

    if args.action == "push":
        if git("branch", "--show-current") != "main":
            stop("switch to the main branch first.")
        if not hooks.installed():
            stop("privacy hooks are missing or changed. Run: python3 tools/install-hooks.py")
        git("fetch", "--quiet", "origin", "main")
        behind = int(git("rev-list", "--count", "HEAD..origin/main"))
        if behind:
            stop("GitHub main has commits that are not here. Resolve that before pushing.")
        if git("status", "--porcelain", "--untracked-files=normal"):
            stop("there are uncommitted changes. Commit or set them aside before retrying the push.")
        run([sys.executable, "-B", str(SITE / "build.py")])
        asm.assemble()
        privacy("--site", str(SITE / "_site"))
        run([sys.executable, "-B", str(TOOLS / "public-check.py"), str(SITE / "_site")])
        smoke_check(SITE / "_site")
        finish_push(repository())
        return

    if not args.dry_run:
        if git("branch", "--show-current") != "main":
            stop("switch to the main branch first.")
        if not hooks.installed():
            stop("privacy hooks are missing or changed. Run: python3 tools/install-hooks.py")
        repo = repository()
        sync_remote()

    index_path = Path(git("rev-parse", "--git-path", "index"))
    if not index_path.is_absolute():
        index_path = SITE / index_path

    original = index_path.read_bytes() if index_path.exists() else None
    original_head = git("rev-parse", "HEAD")
    committed = False
    try:
        run([sys.executable, "-B", str(SITE / "build.py")])
        git("add", "-A")

        with tempfile.TemporaryDirectory(prefix="site-publish-") as tmp:
            message_file = Path(tmp) / "message"
            if args.message:
                message_file.write_text(args.message + "\n", encoding="utf-8")

            # Redact filenames before displaying them, in case a filename is private.
            status_raw = subprocess.run(
                ["git", "-C", str(SITE), "diff", "--cached", "--no-renames", "--name-status", "-z"],
                stdout=subprocess.PIPE, check=True,
            ).stdout.split(b"\0")
            asm.assemble()
            checks = ["--all"]
            if args.message:
                checks += ["--message-file", str(message_file)]
            checks += ["--site", str(SITE / "_site")]
            privacy(*checks)

            print("\nChanges to publish:")
            i = 0
            while i + 1 < len(status_raw):
                change = status_raw[i].decode()
                name = status_raw[i + 1].decode(errors="replace")
                print(f"  {change}\t{scanner.safe(name)}")
                i += 2
            run(["git", "diff", "--cached", "--stat"])

        run([sys.executable, "-B", str(TOOLS / "public-check.py"), str(SITE / "_site")])
        print("\nLocal smoke check:")
        smoke_check(SITE / "_site")

        if not git("diff", "--cached", "--name-only"):
            if args.dry_run:
                print("\nDry run passed. There are no changes to publish.")
                return
            stop("there are no changes to commit.")

        if args.dry_run:
            print("\nDry run passed. Nothing was committed or pushed.")
            return

        # Make sure nothing changed while the checks were running.
        if git("status", "--porcelain", "--untracked-files=normal") and subprocess.run(
            ["git", "-C", str(SITE), "diff", "--quiet"]
        ).returncode:
            stop("files changed during the checks. Run the command again.")
        if git("ls-files", "--others", "--exclude-standard"):
            stop("new files appeared during the checks. Run the command again.")
        if git("rev-parse", "HEAD") != original_head:
            stop("HEAD changed during the checks. Run the command again.")

        with tempfile.TemporaryDirectory(prefix="site-publish-") as tmp:
            message_file = Path(tmp) / "message"
            message_file.write_text(args.message + "\n", encoding="utf-8")
            run(["git", "commit", "--quiet", "-F", str(message_file)])
        committed = True
    finally:
        if not committed:
            if original is None:
                index_path.unlink(missing_ok=True)
            else:
                index_path.write_bytes(original)

    finish_push(repo)


USAGE = """Usage:
  tools/publish.sh "Commit message"       Build, check, commit and push all changes
  tools/publish.sh --dry-run ["message"]  Build and check without committing or pushing
  tools/publish.sh status [commit]        Check the GitHub Actions run once
  tools/publish.sh push                   Retry pushing existing checked commits

Only publish or retry a push after Josef has approved the change."""


def main():
    argv = sys.argv[1:]
    if not argv or argv[0] in ("-h", "--help", "help"):
        print(USAGE)
        return 0

    parser = argparse.ArgumentParser(usage=USAGE, add_help=True)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("-m", "--message")
    parser.add_argument("args", nargs="*")
    parsed = parser.parse_args(argv)

    parsed.action = "publish"
    rest = list(parsed.args)
    if rest and rest[0] in ("status", "push"):
        parsed.action = rest.pop(0)
        if parsed.dry_run or parsed.message is not None:
            parser.error("status and push don't take --dry-run or a message")
        if parsed.action == "status":
            if len(rest) > 1:
                parser.error("status takes at most one commit")
            return status(rest[0] if rest else None)
        if rest:
            parser.error("push takes no extra arguments")
    else:
        if len(rest) > 1 or (rest and parsed.message is not None):
            parser.error("give one commit message, in quotes")
        if rest:
            parsed.message = rest[0]
        if parsed.message is not None:
            parsed.message = parsed.message.strip()
        if not parsed.dry_run and not parsed.message:
            parser.error("a commit message is required")

    lock_path = Path(git("rev-parse", "--git-path", "publish.lock"))
    if not lock_path.is_absolute():
        lock_path = SITE / lock_path
    with lock_path.open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            stop("another publish command is running.")
        publish(parsed)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit("Publish interrupted.")
