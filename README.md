# Software factory

You plan and approve. DeepSeek writes the code. Nothing here runs on Claude; `.claude/skills` is
only the folder name BMAD Loop reads.

```mermaid
flowchart LR
  A[Plan on your PC<br>BMAD] --> B[Press Run<br>GitHub]
  B --> C[Build and test<br>OpenCode + DeepSeek]
  C --> D[Separate review]
  D --> E[Rules check]
  E --> F[Pull request]
  F --> G[You decide]
```

**Status:** on 30 December 2026 it built the three sample stories in `_bmad-output/planning-artifacts/epics.md`
with OpenCode and DeepSeek Flash. All seven builds passed hidden tests, took 8 to 14 minutes and needed no retry.
A fully measured build cost $0.13. DeepSeek's own agent, DSH, passed five of six at about $0.14 a story.

## Set up once
1. In **Settings, Secrets and variables, Actions**, add `DEEPSEEK_API_KEY`. Use a separate key with a
   small balance, because generated code can read it while a story is being built.
2. In **Settings, Actions, General**, turn on **Allow GitHub Actions to create and approve pull requests**.
3. On your PC, install [Node.js](https://nodejs.org) 24 and [uv](https://docs.astral.sh/uv/getting-started/installation/), then run `npm install -g opencode-ai@1.19.6`.
   Open this folder, run `opencode`, and use `/connect` to add your DeepSeek key.

## Use it
1. **Plan** on your PC in OpenCode. Ask for each skill in turn: `bmad-prd`, `bmad-architecture`,
   `bmad-create-epics-and-stories`, `bmad-sprint-planning`. If you are unsure what comes next, ask `bmad-help`.
2. **Approve.** Check `factory/critical.txt`, then merge the plan into `main`.
3. **Build.** On GitHub, open **Actions, Build next story, Run workflow**.
4. **Decide.** Read the pull request. Merge it, or comment `/fix` and what you want changed, for example
   `/fix reject prices above 1,000,000`. The change arrives on the same pull request. Only the repository's
   owner can use `/fix`. To start over, close the pull request and delete its branch.

Merge one pull request before you build the next story. Stories in `factory/critical.txt` are refused:
build those on your PC with the `bmad-build` skill, which asks you to approve the approach.

DeepSeek charges double on weekdays at 01:00–04:00 and 06:00–10:00 UTC.

This repository is public, so everyone can see plans, code and run logs. Keep client work and private
details in a private copy. Only people with write access can press Run.

## If no pull request appears
The run's summary page says why. Full logs are attached to the run for 14 days.

## What is ours
| File | Job |
|---|---|
| `.github/workflows/build.yml` | The Run button |
| `factory/key.sh` | Checks that the DeepSeek key works and has credit |
| `factory/build.sh` | Builds one story |
| `factory/check.py` | Stops deleted tests, a changed test command, missing tests and edits to the factory |
| `factory/scan.sh` | Blocks uploads that contain the model key |
| `.github/workflows/fix.yml`, `factory/fix.sh` | Make the change asked for in a `/fix` comment |
| `factory/open-pr.sh` | Repeats the check, then opens or updates the pull request |
| `factory/policy.toml` | BMAD Loop settings: OpenCode and DeepSeek for every stage |

Everything else is [BMAD](https://github.com/bmad-code-org/BMAD-METHOD) 6.12.4 and
[BMAD Loop](https://github.com/bmad-code-org/bmad-loop) 0.13.2, as installed, under the license in
`LICENSE-BMAD`. OpenCode stays on 1.x because
that BMAD Loop release does not support 2.x.
