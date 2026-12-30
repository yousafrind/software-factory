---
title: 'Total an invoice'
type: 'feature'
created: '2026-12-30'
status: 'done'
baseline_revision: '6b11076586282e8f637ab3fb45aa3b1d4fb581b7'
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** The invoice library has no way to total invoice lines, so a small business owner cannot produce a correct bill with VAT broken down by rate.

**Approach:** Add `src/totals.js` exporting `totalInvoice(lines)` that sums line nets exactly as decimal strings, computes VAT once per canonical VAT rate with half-up rounding to the cent, and returns net, VAT, gross and per-rate VAT.

## Boundaries & Constraints

**Always:** Use integer/BigInt decimal arithmetic (never floating point); accept money as decimal strings; compute VAT once on each rate's summed net; round half up to the cent; canonicalise equal rates such as `"20"` and `"20.0"` to the shortest form; validate every line and throw a `RangeError` naming the 1-based line position and the offending field.

**Never:** Use floating-point arithmetic for money or VAT; round VAT line by line; depend on any external package; reject valid rates with arbitrary decimal precision; write to `sprint-status.yaml`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Mixed rates | `[{quantity:2,unitPrice:"19.99",vatRate:"20"},{quantity:1,unitPrice:"5.00",vatRate:"0"}]` | `{net:"44.98",vat:"8.00",gross:"52.98",vatByRate:{"0":"0.00","20":"8.00"}}` | No error expected |
| Grouped rounding | Three `{quantity:1,unitPrice:"0.33",vatRate:"10"}` lines | Net `"0.99"`, VAT `"0.10"` (once on rate net) | No error expected |
| Half-up cent | One `{quantity:1,unitPrice:"0.10",vatRate:"17.5"}` | VAT `"0.02"` | No error expected |
| Equal rates | Lines at `"20"` and `"20.0"` | Single `"20"` key in `vatByRate` | No error expected |
| Empty list | `[]` | `{net:"0.00",vat:"0.00",gross:"0.00",vatByRate:{}}` | No error expected |
| Invalid price | `unitPrice` with >2 decimals, negative, or malformed | Throw `RangeError` | Message names 1-based line and `unitPrice` |
| Invalid rate | Negative or malformed `vatRate` | Throw `RangeError` | Message names 1-based line and `vatRate` |
| Invalid quantity | `quantity` not a whole number > 0 | Throw `RangeError` | Message names 1-based line and `quantity` |

</intent-contract>

## Code Map

- `package.json` -- ESM (`"type": "module"`), Node >=24, test script `node --test`; do not change the test command.
- `_bmad-output/planning-artifacts/epics.md` -- Story 1.1 acceptance criteria and library-wide constraints (no dependencies, decimal strings, `src/` and `test/`).
- `src/totals.js` -- new module to create with `totalInvoice(lines)`.
- `test/totals.test.js` -- new `node:test` suite covering the I/O matrix and validation criteria.
- `factory/critical.txt` -- this story is not listed as critical.

## Tasks & Acceptance

**Execution:**
- `src/totals.js` -- implement `totalInvoice(lines)` with exact BigInt cents arithmetic, validation, rate canonicalisation, per-rate VAT grouping, half-up rounding, and `"0.00"` formatting; export it as a named export.
- `test/totals.test.js` -- add `node:test` tests using `node:assert/strict` for every row in the I/O matrix plus the exact Story 1.1 example; run via `npm test`.

**Acceptance Criteria:**
- Given `src/totals.js` exports `totalInvoice`, when I total two `"19.99"` at `"20"` and one `"5.00"` at `"0"`, then I get `{net:"44.98",vat:"8.00",gross:"52.98",vatByRate:{"0":"0.00","20":"8.00"}}`.
- Given several lines with the same rate, when I total them, then VAT is rounded half up once on that rate's net sum, and three `"0.33"` lines at `"10"` give VAT `"0.10"` while one `"0.10"` at `"17.5"` gives `"0.02"`.
- Given equal rates in different forms, when I total them, then they share one `vatByRate` key shown in shortest form.
- Given an empty list, when I total it, then every amount is `"0.00"` and `vatByRate` is empty.
- Given a price with more than two decimals, a negative price or rate, or a quantity that is not a whole number above zero, when I total it, then a `RangeError` names the line position (from 1) and the field.

## Spec Change Log

## Review Triage Log

### 2026-12-30 — Review pass
- verdicts: 20 findings — high 0, medium 1, low 13, false 6, maybe-false 0
- findings:
  - `[low]` `[patch]` Defensive checks for non-array lines, non-object lines, and missing fields had no tests — added tests asserting `RangeError` with line position and offending field where applicable.
  - `[low]` `[patch]` Non-string `unitPrice` and `vatRate` rejection branches were untested — added numeric and `null` cases asserting `RangeError` naming line and field; grouped with the verification-gap finding on the same missing type-guard coverage.
  - `[low]` `[patch]` `group.vatCents` was assigned but never read — removed the unused assignment.
  - `[false]` `[reject]` Duplicated decimal regex constants and validation checks — both patterns are identical today and each parser enforces its own additional constraints; no bad outcome occurs at the cited location.
  - `[low]` `[patch]` `parseQuantity` accepted integers above `Number.MAX_SAFE_INTEGER` — switched to `Number.isSafeInteger` and added an unsafe-integer rejection test; grouped with the edge-case finding on the same defect.
  - `[low]` `[patch]` Valid price forms with fewer than two decimals or leading zeros were untested — added a test covering `"5"`, `"5.5"`, `"01.00"`, and `"0"` with two-decimal totals.
  - `[low]` `[patch]` Valid rate forms with arbitrary precision, leading zeros, and trailing fractional zeros were untested — added tests covering `"12.25"`, `"0.0001"`, and `"020.50"` alongside `"20.5"` with canonical grouping; grouped with the two verification-gap rate findings on the same missing rate-form coverage.
  - `[low]` `[patch]` Line-position assertions for invalid `unitPrice` and `quantity` only exercised line 1 — added line-3 invalid-price and invalid-quantity cases.
  - `[false]` `[reject]` `vatByRate` ordinary-object ordering and inherited properties — property order is not part of the contract, canonical rate keys are decimal strings so prototype-sensitive names are unreachable, and tests assert full map contents.
  - `[false]` `[reject]` Critical-story classification debate — this is a pure decimal-arithmetic library with no payment processing, login, personal data, or deletion, and `factory/critical.txt` is factory-owned and must not be edited by a story.
  - `[false]` `[reject]` I/O matrix allegedly out of sync with malformed price tests — the matrix rows already include "malformed", and the suggested edit would modify the read-only intent-contract; malformed and missing fields fail the field parsers naming line and field.
  - `[low]` `[patch]` `lines.forEach` skipped sparse-array holes so a missing line was silently ignored — replaced with an indexed loop so holes throw `RangeError` naming that line, and added a sparse-array test; grouped with the edge-case finding on the same defect.
  - `[low]` `[patch]` `Number.isInteger` let quantities above `Number.MAX_SAFE_INTEGER` convert imprecisely — replaced with `Number.isSafeInteger` and added a test; grouped with the matching blind-hunter finding.
  - `[low]` `[patch]` Sparse-array hole was not validated as a line — fixed by the indexed-loop change and sparse-array test; shares the route of the sparse-hole group.
  - `[false]` `[reject]` Non-object line error does not name a field — a non-object line has no offending field; the intent's field-naming requirement applies to invalid price, rate, and quantity, all of which name the field.
  - `[medium]` `[patch]` No test exercised an exact half-cent tie for half-up rounding — added a test with `"0.10"` at `"25"` asserting VAT `"0.03"`.
  - `[low]` `[patch]` Trailing zeros after a non-zero fractional rate digit were untested — added `"020.50"` alongside `"20.5"` asserting one canonical `"20.5"` key; shares the rate-form coverage route.
  - `[low]` `[patch]` Rates with more than one significant fractional digit were untested — added `"12.25"` and `"0.0001"` assertions; shares the rate-form coverage route.
  - `[low]` `[patch]` Non-string `unitPrice` and `vatRate` validation branches were untested — added numeric and `null` cases asserting `RangeError` naming line and field; grouped with the matching blind-hunter finding.
  - `[false]` `[reject]` Diff lacks finalized status, `operator_actions`, and `Auto Run Result` — the diff was captured during review before finalization, which happens later in this pass; the story's AC include no human-only actions so `awaiting-operator` and `operator_actions` do not apply, and `sprint-status.yaml` is correctly untouched.

### 2026-12-30 — Follow-up review pass
- verdicts: 16 findings — high 0, medium 2, low 6, false 8, maybe-false 0
- findings:
  - `[low]` `[patch]` `epic-1-context.md` claimed planning artifacts were unavailable though `epics.md` exists — reworded to state only the epics file was available and no separate PRD, architecture, or UX documents were present.
  - `[false]` `[reject]` `sprint-status.yaml` marks the story `done` while the spec was `in-review` — `sprint-status.yaml` is orchestrator-owned bookkeeping that this workflow must never write or revert; the spec is finalized to `done` at the end of this pass.
  - `[medium]` `[patch]` No test distinguished per-rate VAT rounding from rounding the aggregate VAT across rates — added a case with `"0.04"` at `"10"` and `"0.02"` at `"20"` asserting `vat` `"0.00"` and per-rate keys `"0.00"`.
  - `[low]` `[patch]` Safe-integer quantity acceptance and infinite quantity rejection were untested — added a `Number.MAX_SAFE_INTEGER` acceptance test and `Infinity`/`-Infinity` rejection assertions.
  - `[low]` `[patch]` No test proved BigInt exactness beyond JavaScript's safe integer range — added a large `unitPrice` case asserting exact `net`, `vat`, and `gross`.
  - `[low]` `[patch]` Malformed-rate coverage was weaker than malformed-price coverage — added rejection cases `"1."`, `".5"`, `"1e2"`, `"19,99"`, and surrounding spaces plus canonicalisation of `"000.000"` to `"0"` and `"00.50"` to `"0.5"`.
  - `[low]` `[patch]` Non-array input only asserted the error class — added an assertion that the message mentions an array.
  - `[false]` `[reject]` Duplicated `PRICE_PATTERN` and `RATE_PATTERN` constants — carried: both patterns are identical today and each parser enforces its own additional constraints; no bad outcome occurs at the cited location.
  - `[low]` `[reject]` `totalInvoice` lacks JSDoc and an external usage example — not required by the intent and the API is self-describing from `src/totals.js` and its tests; documentation is more than a direct correction.
  - `[false]` `[reject]` Revert the `sprint-status.yaml` edit to `backlog` — orchestrator owns `sprint-status.yaml`; this workflow must never write or revert it, and a `done` row is orchestrator bookkeeping, not a defect.
  - `[medium]` `[patch]` Half-up rounding's below-half path was never observed — added a test with `"0.10"` at `"24"` asserting VAT `"0.02"` and `vatByRate["24"]` `"0.02"`.
  - `[false]` `[reject]` Diff edits `sprint-status.yaml`, violating the intent's Never — the orchestrator owns `sprint-status.yaml` and made that bookkeeping change; this workflow must not revert it and did not add it as part of the implementation.
  - `[false]` `[reject]` Non-object and non-array errors do not name a field — carried for non-object lines: a non-object line has no offending field; non-array input has no line at all, and every invalid `unitPrice`, `vatRate`, and `quantity` names line and field.
  - `[false]` `[reject]` Spec triage says `sprint-status.yaml` is untouched while the diff shows it edited — the orchestrator updated `sprint-status.yaml` after the prior pass; the historical log row is accurate and this workflow must not modify `sprint-status.yaml`.
  - `[false]` `[reject]` Tests exercise defensive behavior beyond the I/O matrix — extra validation is a defensible reading of "validate every line" and causes no divergence from the matrix outcomes.
  - `[false]` `[reject]` Process artifacts are not exercised by tests — specs, context, and triage logs are workflow bookkeeping rather than product behavior; the product surface is fully tested.

## Design Notes

- Represent unit prices as BigInt cents (`parsePrice` rejects >2 decimals); represent rates as a BigInt numerator plus decimal scale (`"17.5"` -> 175 / 10).
- Per-rate net cents = sum of `BigInt(quantity) * unitPriceCents`; VAT cents = half-up of `netCents * rateNum / (100 * 10^scale)` using integer quotient/remainder and `2*remainder >= denominator`.
- Total net and VAT are sums of the per-rate values, so gross = net + vat and matches the per-rate breakdown exactly.
- Rate key canonicalisation strips leading zeros and trailing fractional zeros (`"020.00"` -> `"20"`, `"0.0"` -> `"0"`).

## Verification

**Commands:**
- `npm test` -- expected: all tests in `test/` pass under `node --test`.
- `python3 factory/check.py` -- expected: no problems reported for the story diff.

## Auto Run Result

Status: done

Summary: Added `src/totals.js` exporting `totalInvoice(lines)` with exact BigInt decimal arithmetic, per-rate VAT calculated once on each canonical rate's net sum with half-up cent rounding, two-decimal string formatting, and `RangeError` validation naming the 1-based line and offending field. The follow-up review pass strengthened the test suite around per-rate vs aggregate rounding, below-half rounding, large-value BigInt exactness, quantity boundaries, malformed rates, and the non-array error message, and corrected a stale note in `epic-1-context.md`.

Files changed:
- `src/totals.js` -- new invoice totalling module.
- `test/totals.test.js` -- `node:test` suite covering the Story 1.1 matrix, validation, canonicalisation, rounding, boundary, and exactness cases.
- `_bmad-output/implementation-artifacts/epic-1-context.md` -- compiled Epic 1 planning context with corrected planning-artifact note.
- `_bmad-output/implementation-artifacts/spec-1-1-total-an-invoice.md` -- story spec, triage log, and result.
- `_bmad-output/implementation-artifacts/sprint-status.yaml` -- orchestrator-owned status bookkeeping; not modified by this workflow.

Review findings breakdown: Prior pass had 20 findings (14 patched, 6 rejected false, 0 deferred). This follow-up pass had 16 findings — 7 patched (2 medium, 5 low) across 7 entries, 0 deferred, and 9 rejected as false (1 low rejected, 8 false). Rejected findings: duplicate regex constants carried false; sprint-status mismatch, sprint-status revert, sprint-status forbidden-edit, and artifact-vs-diff claims are orchestrator-owned bookkeeping this workflow must not touch; non-object/non-array field naming carried false; defensive tests beyond matrix are defensible; process artifacts are not product behavior; JSDoc not required by intent. Follow-up review recommendation: false — on a follow-up pass no `high` entry was patched; the work has converged.

Verification performed: `npm test` passed all 23 tests; `python3 factory/check.py` exited 0 with no problems.

Residual risks: none known. Quantities are limited to safe positive integers, and prices/rates must be non-negative decimal strings as specified.

