#!/bin/sh
# Second half of the Run button and of /fix, which sets PR to the pull request's number.
# Everything in $1 came from generated code: read it, never run it.
set -eu
out=$1
printf '%s' "$STORY" | grep -Eqx '[a-z0-9][a-z0-9-]*' || { echo "Unexpected story name."; exit 1; }
branch="factory/$STORY"
body=$(mktemp)
check=$(mktemp)
cp factory/check.py "$check"   # the approved copy, taken before the story's files arrive

git fetch -q "$out/story.bundle" HEAD
story=$(git rev-parse FETCH_HEAD)
base=$(git merge-base "$GITHUB_SHA" "$story")
git switch -q --detach "$story"
if ! notes=$(python3 -I "$check" "$base"); then
  printf '### The story broke a rule, so nothing was pushed\n%s\n' "$notes" | tee -a "$GITHUB_STEP_SUMMARY"
  exit 1
fi

# Indented text is shown as is, so nothing in it can become a link or a mention.
{
  if [ -n "${PR:-}" ]; then echo "The change is on this pull request."
  else echo "Built and reviewed by the software factory. Only you can merge it. To ask for a change, comment \`/fix\` and what you want."; fi
  [ -z "$notes" ] || printf '\n**Look at these first**\n\n%s\n' "$(printf '%s\n' "$notes" | sed 's/^/    /')"
  printf '\n**Test output** (last 40 lines)\n\n'
  tail -n 40 "$out/tests.log" | cut -c1-300 | sed 's/^/    /'
  printf '\nThe story and its review notes are in `_bmad-output/implementation-artifacts`. [Full logs](%s)\n' \
    "$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
} > "$body"

git push -q origin "$story:refs/heads/$branch"
if [ -n "${PR:-}" ]; then
  gh pr comment "$PR" --body-file "$body"
elif url=$(gh pr create --base "$BASE_BRANCH" --head "$branch" --title "$STORY" --body-file "$body"); then
  echo "### [Pull request ready]($url)" >> "$GITHUB_STEP_SUMMARY"
else
  echo "### [Open the pull request]($GITHUB_SERVER_URL/$GITHUB_REPOSITORY/compare/$BASE_BRANCH...$branch?expand=1). GitHub did not let the factory do it: turn on Settings, Actions, General, \"Allow GitHub Actions to create and approve pull requests\"." >> "$GITHUB_STEP_SUMMARY"
fi
