#!/bin/sh
# Builds one story on a new branch. Used by the Run button, and by you on Linux or WSL.
# Usage: factory/build.sh [story-key]
set -eu
cd "$(git rev-parse --show-toplevel)"
base=$(git rev-parse HEAD)
export FACTORY_BASE="$base"
mkdir -p .bmad-loop
cp factory/policy.toml .bmad-loop/policy.toml
bmad-loop validate

plan=$(bmad-loop run --dry-run --max-stories 1 ${1:+--story "$1"})
story=$(printf '%s\n' "$plan" | sed -n 's/^  \([^ ]*\) (epic .*/\1/p')
[ -n "$story" ] || { printf '%s\n' "$plan"; echo "No story is ready to build."; exit 1; }
if grep -qxF "$story" factory/critical.txt; then
  echo "$story is marked critical. Build it with OpenCode on your PC, or name another story."
  exit 1
fi

if git show-ref -q --verify "refs/remotes/origin/factory/$story"; then
  echo "$story already has a branch on GitHub. Merge its pull request, or close it and delete the branch, then run again."
  exit 1
fi

git switch -c "factory/$story"
bmad-loop run --story "$story" --max-stories 1
python3 -I -c 'import json,sys; print("Tokens:", json.load(open(sys.argv[1]))["tasks"][sys.argv[2]]["tokens"])' \
  "$(ls -t .bmad-loop/runs/*/state.json | head -n 1)" "$story" || true
# `run` exits 0 even when a story is deferred, so look at the board.
grep -Eq "^ *$story: *done *$" _bmad-output/implementation-artifacts/sprint-status.yaml \
  || { bmad-loop status || true; echo "$story was not finished."; exit 1; }
[ -z "$(git status --porcelain)" ] || { git status --short; echo "Uncommitted files were left behind."; exit 1; }
echo "$story is built on branch factory/$story."
