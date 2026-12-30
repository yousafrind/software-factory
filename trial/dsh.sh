#!/bin/bash
# Builds one story with DSH: the same skill, checks, retry and separate review as BMAD Loop gives OpenCode.
set -uo pipefail
story=$1; out=$2; mkdir -p "$out"; base=$(git rev-parse HEAD)
export FACTORY_BASE=$base BMAD_LOOP_MODE=1 BMAD_LOOP_STORY_KEY=$story DSH_TELEMETRY_MODE=DISABLED DSH_HOME=$out/dsh-home
n=0
agent() {
  n=$((n+1)); local t=$SECONDS
  timeout 45m dsh --profile headless --patch trial/no-log-upload.yml --json --permission-mode danger-full-access "$1" \
    > "$out/session-$n.jsonl" 2> "$out/session-$n.err"
  local rc=$?
  echo "session $n: exit $rc, $((SECONDS-t)) seconds" | tee -a "$out/result.txt"
  [ $rc = 0 ] || { tail -c 3000 "$out/session-$n.err"; tail -n 3 "$out/session-$n.jsonl" | cut -c1-1500; }
}
verify() { { [ -n "$(git status --porcelain)$(git rev-list "$base..HEAD")" ] && python3 factory/check.py && npm test; } > "$out/verify.log" 2>&1; }

agent "Use the bmad-build-auto skill now: $story"
if ! verify; then
  agent "Use the bmad-build-auto skill now: Resume story $story. Its checks failed; repair the work so they pass. Output of the checks:
$(tail -c 4000 "$out/verify.log")"
fi
spec=$(grep -rl "$(echo "$story" | cut -d- -f1-2)" _bmad-output/implementation-artifacts --include='spec-*.md' | head -1)
[ -z "$spec" ] || agent "Use the bmad-build-auto skill now: $PWD/$spec"
verify && echo "checks: pass" >> "$out/result.txt" || echo "checks: fail" >> "$out/result.txt"
git add -A; git commit -qm "trial: $story with DSH" || true
git diff --binary "$base" HEAD > "$out/story.patch"
rm -rf "$out/dsh-home/profiles"
cat "$out/result.txt"
echo "=== PATCH"; cat "$out/story.patch"; echo "=== END PATCH"
echo "=== USAGE"
for f in "$out"/dsh-home/sessions/*/*/session.v4.jsonl.zstd; do
  zstd -dcq "$f" | jq -c 'select(.. | objects | has("usage")) | {type, model: ([.. | .model? // empty] | first), usage: ([.. | .usage? // empty] | first)}' 2>&1 | cut -c1-400 | sed "s/^/$(basename "$(dirname "$f")" | tail -c 7) /"
done
echo "=== END USAGE"
zstd -dcq "$(ls "$out"/dsh-home/sessions/*/*/session.v4.jsonl.zstd | head -1)" | jq -r .type | sort | uniq -c
