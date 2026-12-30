---
title: 'Show how late unpaid invoices are'
type: 'feature'
created: '2026-12-30'
status: 'done'
baseline_revision: '3fc66c36789087b57f9434c7171dfa4dae90a0e8'
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** A small business owner needs unpaid invoices grouped by how overdue they are so they know whom to chase first, without depending on the computer's time zone.

**Approach:** Add a pure `ageInvoices(invoices, today)` function in `src/ageing.js` that validates dates, excludes paid invoices, buckets each unpaid invoice by days overdue, sums group amounts as two-decimal strings, and orders each group's invoice numbers most overdue first.

## Boundaries & Constraints

**Always:** Use Node 24 ES modules with no dependencies. Accept dates only as strict `"YYYY-MM-DD"` calendar dates and compute day differences in UTC so time zones and daylight saving changes never affect grouping. Keep input order for invoices with equal days overdue. Format every group total as a decimal string with exactly two decimals. Leave paid invoices out of all groups and totals.

**Never:** Use floating-point arithmetic for money, rely on local-time date parsing, mutate the input list, or add new dependencies.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Due today or later | Invoice due equal to or after `today` | Invoice number in `current`, amount in `current.total` | No error expected |
| Boundary lateness | Invoices 1, 30, 31, 60, 61, 90 and 91 days late | Each lands in `days1to30`, `days31to60`, `days61to90`, or `over90` respectively | No error expected |
| Ordering and ties | Several invoices in one group | Invoice numbers ordered most overdue first; equal lateness keeps input order | No error expected |
| Paid invoice | Invoice with `paid: true` | Omitted from every group and total | No error expected |
| Empty list | `invoices` is `[]` | Every group has `total: "0.00"` and `invoices: []` | No error expected |
| Invalid invoice date | Non-existent date such as `"2026-02-30"` or wrong format | No result returned | `RangeError` message names the invoice number |
| Invalid today | `today` is invalid or wrongly formatted | No result returned | `RangeError` message names `today` |

</intent-contract>

## Code Map

- `package.json` -- ESM project using `node --test`; no dependencies.
- `src/ageing.js` -- new module to create; must export `ageInvoices(invoices, today)`.
- `test/ageing.test.js` -- new `node:test` suite covering all acceptance criteria and the I/O matrix.
- `_bmad-output/planning-artifacts/epics.md` -- Story 1.3 requirements and project conventions.

## Tasks & Acceptance

**Execution:**
- `src/ageing.js` -- implement strict `YYYY-MM-DD` calendar date validation, UTC day-difference calculation, paid-invoice filtering, bucketing (`current`, `days1to30`, `days31to60`, `days61to90`, `over90`), most-overdue-first stable ordering, and exact decimal-string totals -- satisfies the exported API and edge cases.
- `test/ageing.test.js` -- add tests for output shape, boundaries, ordering/ties, paid exclusion, two-decimal totals, invalid invoice date, and invalid `today` -- proves every acceptance criterion.

**Acceptance Criteria:**
- Given `src/ageing.js` exports `ageInvoices(invoices, today)`, when aging a list, then the result has `{ current, days1to30, days31to60, days61to90, over90 }`, each `{ total, invoices }`, with `total` a two-decimal string and `invoices` ordered most overdue first while preserving input order for ties.
- Given an invoice due today or later, when aging it, then it is in `current`.
- Given invoices 1, 30, 31, 60, 61, 90 and 91 days late, when aging them, then each is in the group its name says regardless of host time zone or daylight saving changes.
- Given a paid invoice, when aging the list, then it is left out.
- Given a date that does not exist or is in another format, when aging the list, then a `RangeError` names the invoice number, or `today` when `today` is the bad date.

## Spec Change Log

## Review Triage Log

### 2026-12-30 — Review pass
- verdicts: 25 findings — high 0, medium 5, low 13, false 7, maybe-false 0
- findings:
  - `[low]` `[reject]` Non-array `invoices` silently returns empty groups — invalid input outside the intent's list contract; fixing adds a guard for a case users do not hit in normal use.
  - `[low]` `[reject]` Null entries skipped and `paid` only matches literal `true` — malformed entries are outside the stated invoice shape; adding validation branches is complexity beyond the story.
  - `[low]` `[reject]` Amounts with more than two decimals are rounded and negative rounding differs from half-up — amount precision beyond two decimals and negative amounts are unspecified out-of-contract inputs; no intent requirement violated.
  - `[low]` `[reject]` Negative amounts accepted — not specified by Story 1.3; guarding it adds validation complexity for an uncommon input.
  - `[low]` `[patch]` `parseCents` error paths untested — added a test asserting a malformed amount throws `RangeError` naming the invoice number.
  - `[low]` `[reject]` `invoice.number` not validated — number is part of the stated invoice contract; guarding missing values adds out-of-scope validation.
  - `[false]` `[reject]` Paid invoices skipped before date validation — AC explicitly says a paid invoice is left out, so validating an excluded record is not required.
  - `[medium]` `[patch]` Time-zone/DST independence not exercised — tests ran only in ambient UTC; grouped with the time-zone verification finding and added a child-process test with `TZ=America/New_York`.
  - `[low]` `[patch]` Leap-day and year-boundary dates untested — added valid `2024-02-29` and invalid `2025-02-29` invoice assertions.
  - `[low]` `[reject]` I/O matrix lacks invalid-amount/non-array/malformed rows — fix would edit this build's spec, which is forbidden.
  - `[false]` `[reject]` Ordering within `current` unspecified — AC only requires most overdue first within a group and input order for ties; future-due ordering is not contradicted.
  - `[false]` `[reject]` Error tests use loose regexes — tests still assert the message names the invoice or `today`, which is the AC's requirement.
  - `[low]` `[patch]` Epic context said planning artifacts unavailable while spec cites `epics.md` — removed the inaccurate sentence.
  - `[low]` `[reject]` Non-array `invoices` silently returns zeroed groups — same out-of-contract input as above; fixing adds a validation guard.
  - `[low]` `[reject]` Null/falsy entries and non-boolean `paid` not validated — out-of-contract entries; validation is outside the story.
  - `[low]` `[reject]` Missing invoice number leaks `undefined` — out-of-contract invoice shape; guard adds unrequested surface.
  - `[false]` `[reject]` Paid invoice with malformed date silently ignored — AC says paid invoices are left out; no requirement to validate them.
  - `[medium]` `[patch]` Paid-invoice test asserted wrong bucket (`over90` instead of `days61to90`), so removing the paid filter would still pass — test now asserts `days61to90` is empty with `"0.00"`.
  - `[medium]` `[patch]` Exact decimal test also passed with floating point after `toFixed` — added a large-amount assertion that loses cents under IEEE-754 arithmetic.
  - `[medium]` `[patch]` Time-zone/DST independence never exercised — added a child-process test with `TZ=America/New_York` asserting identical boundary grouping.
  - `[low]` `[reject]` Negative amounts, >2-decimal amounts, non-array and null entries silently coerced — out-of-contract inputs; guards add unrequested validation complexity.
  - `[false]` `[reject]` Process surface not yet finalized or committed — this is expected mid-review state; finalization follows triage.
  - `[medium]` `[patch]` Time-zone criterion asserted only at ambient-environment proxy surface — addressed by the child-process non-UTC TZ/DST test patch.
  - `[false]` `[reject]` Spec adds self-authored criteria beyond the story text — spec elaboration is allowed; no conflicting intent.
  - `[false]` `[reject]` `awaiting-operator` branch dormant — Story 1.3 has no human-only acceptance criteria, so the branch correctly does not apply.

### 2026-12-30 — Review pass
- verdicts: 36 findings — high 0, medium 2, low 22, false 12, maybe-false 0
- findings:
  - `[low]` `[reject]` Non-array `invoices` silently returns empty groups — carried: prior triage rejected this out-of-contract input as adding an unrequested guard.
  - `[low]` `[reject]` Falsy entries skipped and truthy non-objects fail with undefined number — carried: prior triage rejected malformed-entry validation as outside the invoice shape.
  - `[low]` `[reject]` Missing/non-string `invoice.number` yields `undefined` in output/error text — carried: prior triage rejected number validation as outside the stated contract.
  - `[low]` `[reject]` Amount error message does not state expected format — the message still names the invoice and offending value; wording is cosmetic and not required by the intent, so not worth changing.
  - `[low]` `[reject]` Amounts with more than two decimals silently rounded — carried: prior triage rejected precision beyond two decimals as out-of-contract input; the intent does not specify rounding versus rejection.
  - `[low]` `[reject]` Negative amounts accepted and reduce totals — carried: prior triage rejected negative amounts as unspecified out-of-contract input.
  - `[low]` `[reject]` Only literal `paid === true` excludes an invoice — carried: prior triage rejected non-boolean `paid` validation as outside the stated invoice shape.
  - `[low]` `[reject]` I/O matrix lacks malformed-amount/non-array/malformed rows — carried: prior triage rejected because the fix would edit this build's spec.
  - `[false]` `[reject]` Ordering within `current` unspecified while code sorts by `daysLate` — carried: prior triage found the AC defines ordering only within each group and does not contradict this ordering.
  - `[low]` `[reject]` Tests lack cases for non-string date, non-array invoices, missing number — non-string/non-array/missing-number inputs are outside the contract, and removing the typeof guard still throws `RangeError` via the regex; no demonstrated regression.
  - `[false]` `[reject]` Paid-exclusion test does not assert absence from every bucket — checked: the paid fixture due 2026-04-01 falls only in `days61to90`, which the test already asserts empty, so removing the paid filter fails that assertion.
  - `[low]` `[patch]` Tests lack non-string amount, >2-decimal, and negative cases — added a `RangeError` test for a numeric amount; >2-decimal and negative inputs remain rejected as out-of-contract.
  - `[false]` `[reject]` Spec status in-review vs sprint-status done and iteration 0 — carried: prior triage rejected mid-review process state; the sprint-status row is orchestrator bookkeeping, not a defect.
  - `[false]` `[reject]` Spec Change Log empty despite review patches — the change log records only bad_spec amendments; patches are logged in the triage log and Auto Run Result, so nothing is missing.
  - `[low]` `[reject]` Triage log repeats findings and summary is ambiguous — historical ledger is not rewritten, and any fix would edit this build's spec.
  - `[low]` `[reject]` Verification lists commands without actual output and context is empty — finalization records actual outcomes under Auto Run Result; any edit here edits the spec.
  - `[false]` `[reject]` Cross-story money validation differs from Story 1.1 — epic context states each story stands alone; Story 1.1's price/rate validation is not part of Story 1.3's intent, so no cross-story requirement is violated.
  - `[low]` `[reject]` No JSDoc for `ageInvoices` — documentation was not requested and the spec/tests already define the shape; cosmetic only.
  - `[low]` `[reject]` TZ test does not verify the environment honors `TZ` — Node honors `TZ` on the project's POSIX test/CI environment; guarding unsupported platforms adds complexity for an unlikely case.
  - `[false]` `[reject]` `today` validated before invoices with no precedence test — the intent specifies no precedence, and an invalid `today` always throws a `RangeError` naming `today`, satisfying the AC.
  - `[low]` `[reject]` Non-array `invoices` silently zeroes groups — carried: prior triage rejected this out-of-contract input.
  - `[low]` `[reject]` Truthy non-boolean `paid` treated as unpaid — carried: prior triage rejected non-boolean `paid` validation.
  - `[low]` `[reject]` Null/undefined entries silently dropped — carried: prior triage rejected malformed-entry validation.
  - `[low]` `[reject]` Missing/non-string `invoice.number` leaks undefined — carried: prior triage rejected number validation.
  - `[low]` `[reject]` Negative amounts reduce group totals — carried: prior triage rejected negative amounts.
  - `[low]` `[reject]` More-than-two-decimal amounts rounded — carried: prior triage rejected out-of-precision amounts.
  - `[false]` `[reject]` Paid invoice skipped before date validation — carried: prior triage found the AC says paid invoices are omitted, so validating excluded records is not required.
  - `[medium]` `[patch]` Non-mutation test fixture already in sorted order so an in-place sort regression passes — verified the fixture was unchanged by an in-place due-date sort; added a test with out-of-order invoices asserting deep equality.
  - `[low]` `[patch]` Numeric amounts bypass the string-amount guard untested — verified deleting the `typeof` guard let `12.34` through while tests passed; added a `RangeError` naming the invoice test.
  - `[medium]` `[patch]` TZ test window (fall-back only) would pass a local-time parser — verified a local-time parser gives the same boundaries across the fall-back window; added a `Pacific/Apia` date-line-jump test where UTC yields 31 days (`days31to60`) and local parsing yields 30 (`days1to30`).
  - `[false]` `[reject]` Money-precision test samples a proxy and adds amount errors beyond the matrix — the large-amount case does discriminate IEEE-754 drift, the implementation uses exact BigInt cents, and the amount-error test was an accepted prior patch; no divergence causing harm.
  - `[false]` `[reject]` Exclude-before-validate order differs from Approach wording — carried: prior triage found the AC says paid invoices are omitted from every group and total, and no test/behavior contradicts it.
  - `[false]` `[reject]` `current` ordering masked by test input order — carried: prior triage found ordering within `current` unspecified and not contradicted.
  - `[low]` `[reject]` Unspecified-input behavior implemented but untested — carried: prior triage rejected non-array/null/non-boolean-paid handling as out-of-contract.
  - `[false]` `[reject]` Spec embeds self-authored expectations and status mismatch — carried: prior triage rejected spec elaboration and mid-review process state; the fix would edit the spec/orchestrator bookkeeping.
  - `[false]` `[reject]` Internal entry-list projection diverges from contract — the auditor states the observable surface matches the contract; no bad outcome.

## Design Notes

Use UTC calendar arithmetic (`Date.UTC` or equivalent whole-day math) after validating each date's round-trip, so day differences are exact integers unaffected by local offsets. Sum amounts in integer cents or equivalent exact decimal handling, never floating point, and render each total with two decimals.

## Verification

**Commands:**
- `npm test` -- expected: all tests pass, including the new `test/ageing.test.js` suite.
- `python3 factory/check.py` -- expected: exit 0 with no `PROBLEM:` lines.

## Auto Run Result

Status: done

Summary: Follow-up review pass on Story 1.3 invoice ageing. No production code changes were needed; three tests were added to strengthen verification of non-mutation, non-string amount rejection, and UTC day arithmetic across a date-line jump.

Files changed:
- `test/ageing.test.js` -- added tests for non-mutation of an out-of-order input list, `RangeError` naming the invoice for a non-string amount, and UTC grouping across a `Pacific/Apia` date-line jump.
- `src/ageing.js` -- unchanged; production behavior already satisfied the intent.
- `_bmad-output/implementation-artifacts/spec-1-3-show-how-late-unpaid-invoices-are.md` -- recorded the follow-up review triage entry and result.

Review findings breakdown:
- 36 findings triaged: high 0, medium 2, low 22, false 12, maybe-false 0.
- Patches applied: 3 patch entries (medium 2, low 1; 4 finding rows grouped): non-mutation test with out-of-order input, non-string amount `RangeError` test, and `Pacific/Apia` date-line-jump UTC test.
- Items deferred: none.
- Rejected findings (32 rows; per-finding reasons recorded in the Review Triage Log above): out-of-contract input handling (non-array `invoices`, null/falsy entries, missing/non-string `invoice.number`, non-boolean `paid`, negative amounts, >2-decimal amounts); paid invoice skipped before date validation; ordering within `current` unspecified/masked; I/O matrix and spec-ledger edits; mid-review process/status state; amount error wording and missing JSDoc; missing tests for non-string date/non-array/missing number; paid-exclusion test bucket scope; cross-story money validation; TZ environment guard; `today` precedence; money-precision test proxy and extra amount errors; internal entry-list projection.
- Follow-up review recommendation: `false` (follow-up pass; no `high` patch this pass). Patched counts by verdict: high 0, medium 2, low 1.

Verification performed:
- `npm test` -- 15 tests passed, 0 failed.
- `python3 factory/check.py` -- exit 0 with no `PROBLEM:` lines.

Residual risks: out-of-contract inputs (non-array invoices, malformed entries, non-boolean `paid`, negative or >2-decimal amounts) remain permissive by design as previously rejected; the date-line-jump test relies on Node's timezone data for `Pacific/Apia`.

