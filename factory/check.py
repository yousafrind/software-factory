#!/usr/bin/env python3
"""Rules a story must keep. Reads the git diff only; never runs the product's code.

Usage: check.py [base]   (default base: FACTORY_BASE, else origin/main)
Exit 1 and a list of problems when a rule is broken. Notes for the reviewer go to stdout.
"""
import json
import os
import re
import subprocess
import sys

TEST = re.compile(r"(^|/)(tests?|__tests__|spec)/|(^|/)test_[^/]+$|[._-](test|spec)\.[^/]+$")
FACTORY = (".github/", "factory/", ".claude/", ".agents/", ".opencode/", "_bmad/", ".bmad-loop/")
FACTORY_FILES = {"AGENTS.md", "opencode.json", "opencode.jsonc"}
PLANNING = "_bmad-output/"


def git(*args):
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout


def test_script(ref):
    try:
        return json.loads(git("show", f"{ref}:package.json")).get("scripts", {}).get("test")
    except (subprocess.CalledProcessError, ValueError, AttributeError):
        return None


def judge(changes, old_script, new_script):
    """changes: [(status, path)], status A, M, D or T. Returns (problems, notes)."""
    problems, notes = [], []
    code = [(s, p) for s, p in changes if not p.startswith(PLANNING)]
    tests = [(s, p) for s, p in code if TEST.search(p)]
    for _, path in code:
        if path.startswith(FACTORY) or path in FACTORY_FILES:
            problems.append(f"{path} belongs to the factory. Put it back.")
    for status, path in tests:
        if status == "D":
            problems.append(f"{path} is an existing test and was deleted or moved. Put it back.")
        elif status != "A":
            notes.append(f"An existing test was edited: {path}")
    if code and not any(s != "D" for s, _ in tests):
        problems.append("No test was added or changed for this story.")
    if old_script != new_script:
        if old_script is None:
            notes.append(f"The test command was set to: {new_script}")
        else:
            problems.append(f"The test command changed from {old_script!r} to {new_script!r}. Put it back.")
    return problems, notes


def main():
    base = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("FACTORY_BASE", "origin/main")
    # Compare committed and uncommitted work, new files included, without touching the real index.
    index = git("rev-parse", "--git-path", "factory-check-index").strip()
    env = {**os.environ, "GIT_INDEX_FILE": os.path.abspath(index)}
    try:
        subprocess.run(["git", "read-tree", "HEAD"], check=True, env=env)
        subprocess.run(["git", "add", "-A"], check=True, env=env, capture_output=True)
        tree = subprocess.run(["git", "write-tree"], check=True, env=env, capture_output=True, text=True).stdout.strip()
    finally:
        if os.path.exists(index):
            os.remove(index)
    fields = git("diff", "--name-status", "--no-renames", "-z", base, tree).split("\0")[:-1]
    problems, notes = judge(list(zip(fields[::2], fields[1::2])), test_script(base), test_script(tree))
    for note in notes:
        print(f"NOTE: {note}")
    for problem in problems:
        print(f"PROBLEM: {problem}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
