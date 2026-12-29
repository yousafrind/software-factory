#!/bin/sh
# Usage: scan.sh BASE PATH...   Fails if DEEPSEEK_API_KEY is in the story's commits or in any PATH.
# ponytail: finds the key as plain text only; a key with a small balance covers the rest.
set -eu
[ -n "${DEEPSEEK_API_KEY:-}" ] || exit 0
base=$1; shift
found=0
git log -p --text "$base..HEAD" | grep -qF -e "$DEEPSEEK_API_KEY" && found=1
for path; do
  [ ! -e "$path" ] || ! grep -rqaF -e "$DEEPSEEK_API_KEY" "$path" || found=1
done
[ $found = 0 ] || { echo "::error::The model key appeared in the output. Nothing was uploaded. Replace the key."; exit 1; }
