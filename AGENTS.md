# Rules for every agent in this repository

## When planning
- Write small stories. One story is one pull request that a person can read in ten minutes.
- Give every story acceptance criteria that an automated test can prove.
- A story that touches login, payments, personal data or deletion is critical. Add its key to
  `factory/critical.txt`, spelled as in `sprint-status.yaml`. The factory refuses those stories;
  they are built on the owner's PC.
- The first story of a new product sets up `package.json` with a working `npm test`.

## When building
- Do only what the story asks. Use the standard library and installed packages before adding one.
- Add or update a test for every story. `npm test` must pass.
- Never delete, move or weaken an existing test, and never change the test command.
- Leave these alone: `.github/`, `factory/`, `_bmad/`, `.claude/`, `.agents/`, `.opencode/`,
  `opencode.json`, `AGENTS.md`.
- Never print, store or commit keys or passwords.
- If a decision is missing, stop and say what is missing. Do not guess.

`python3 factory/check.py` checks the rules about tests and factory files.
