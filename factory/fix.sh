#!/bin/sh
# Makes the change in $REQUEST on a story's branch. Used by the /fix comment.
# Usage: fix.sh BRANCH TEST_LOG
set -eu
branch=$1; log=$2
check=$(mktemp); cp factory/check.py "$check"
git switch -q "$branch"
FACTORY_BASE=$(git merge-base origin/main HEAD); export FACTORY_BASE
verify() { python3 "$check" > "$log" 2>&1 && npm test >> "$log" 2>&1; }

opencode run "The owner read this story's code and asks for one change:

$REQUEST

Follow AGENTS.md. The story's spec is in _bmad-output/implementation-artifacts. Make only this change, with a test for it, and run npm test. Do not commit." < /dev/null
if ! verify; then
  opencode run --continue "The checks failed. Repair your change so they pass. Output:

$(tail -n 60 "$log")" < /dev/null
  verify || { cat "$log"; echo "The checks still fail."; exit 1; }
fi
git add -A
if git diff --cached --quiet; then echo "Nothing was changed."; exit 1; fi
git commit -qm "Change asked for in review"
cat "$log"
