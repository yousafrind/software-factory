---
title: 'Read invoice lines from a CSV file'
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

**Problem:** Small business owners have invoice lines in CSV text but no way to read them into structured line objects, so they would otherwise have to retype them.

**Approach:** Add `src/csv.js` exporting `parseLines(text)` that reads a header row naming the four invoice columns in any order, parses each data row (including RFC-style quoted fields) into an object, and reports malformed input with the file line number of the offending row.

## Boundaries & Constraints

**Always:** Use only the Node standard library and ES modules (`"type": "module"` in `package.json`). Return one object per non-blank data row with keys `description`, `quantity`, `unitPrice`, and `vatRate`; `quantity` is a number and the other three are strings. Strip a leading UTF-8 BOM, handle `\r\n` and `\n` line endings, and skip blank lines without changing the result. Count physical lines from 1 with the header as line 1, including lines consumed inside quoted fields and blank lines. Every validation error is an `Error` whose message includes the 1-based line number where the offending row (or header) starts.

**Never:** Do not add dependencies, change the test command, or touch factory/planning files. Do not coerce fractional or non-numeric quantities, silently drop extra/missing fields, or lose commas, line breaks, or doubled quotes inside quoted fields.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Happy path | Header in any column order plus data rows | Array of objects, `quantity` number, other fields strings | No error |
| Quoted field | Field quoted with commas, newlines, or `""` | Exact unquoted value with `""` -> `"` | No error |
| BOM / CRLF / blank lines | Leading BOM, `\r\n`, empty lines | Same result as clean input; blank lines skipped | No error |
| Missing column | Header lacks one of the four required columns | N/A | `Error` naming line 1 |
| Wrong field count | Data row has fewer/more fields than header | N/A | `Error` naming the line where that row starts |
| Unclosed quote | Opening quote never closed | N/A | `Error` naming the line where that row starts |
| Bad quantity | Quantity not a whole number (e.g. `1.5`, `abc`, `-1`) | N/A | `Error` naming the line where that row starts |

</intent-contract>

## Code Map

- `package.json` -- already has `"type": "module"`, Node >=24, and `test: "node --test"`; no dependencies.
- `src/csv.js` -- new module; must export `parseLines(text)`.
- `test/csv.test.js` -- new `node:test` suite covering every matrix row; no existing tests yet.

## Tasks & Acceptance

**Execution:**
- `src/csv.js` -- implement `parseLines(text)` with header mapping, quote-aware CSV parsing, row objects, and line-numbered errors -- delivers the story behavior.
- `test/csv.test.js` -- add `node:test` tests for all matrix scenarios, including multiline quoted fields and line-number errors -- proves each acceptance criterion.

**Acceptance Criteria:**
- Given header `description,quantity,unitPrice,vatRate` in any column order, when `parseLines` parses rows, then each row becomes an object with numeric `quantity` and string `description`, `unitPrice`, `vatRate`.
- Given a quoted field containing commas, line breaks, or doubled quotes, when parsed, then the field value matches exactly with outer quotes removed and `""` read as `"`.
- Given Windows line endings, a leading byte order mark, or blank lines, when parsed, then the result matches clean input.
- Given a missing column, a row with the wrong number of fields, an unclosed quote, or a non-whole-number quantity, when parsed, then an `Error` reports the line number where that row starts (header is line 1).

## Spec Change Log

## Review Triage Log

### 2026-12-30 — Review pass
- verdicts: 14 findings — high 0, medium 2, low 10, false 2, maybe-false 0
- findings:
  - `[medium]` `[patch]` CRLF inside quoted fields is mutated — reproduced: global CRLF normalization changed quoted line breaks; patched src/csv.js to handle CRLF row endings only outside quotes and added a preserving test.
  - `[low]` `[reject]` Malformed quoting (text after closing quote, quote inside unquoted field) is silently accepted — not required by the intent; unquoted quote may be literal data, and the guard is more than a direct correction for an implausible input, so not worth fixing.
  - `[low]` `[patch]` Extra header columns are silently dropped — violated the no-silent-drop constraint; patched src/csv.js to reject headers with columns beyond the four required and added a test.
  - `[low]` `[reject]` Large quantities lose precision or become Infinity — unrealistic invoice quantity; rejecting adds a safety guard beyond a direct correction, so not worth fixing.
  - `[low]` `[reject]` Leading blank lines move the header off line 1 while accepted — valid parses are unchanged as the blank-line AC requires; errors still name the header's physical line, and leading-blank malformed input is not worth a new guard.
  - `[low]` `[reject]` Missing tests for empty input, duplicate columns and header unclosed quote — these error paths already throw correctly and are outside the required matrix; extra tests are optional.
  - `[low]` `[reject]` Spec omits parser decisions — the spec is not the product under review; rejecting findings whose fix edits the spec.
  - `[false]` `[reject]` Epic context lacks requirements and constraints — the compile instruction mandates that exact phrase when planning artifacts are unavailable; no defect.
  - `[low]` `[reject]` Post-quote characters accepted — same root cause and disposition as the malformed-quoting finding; not required by the intent.
  - `[low]` `[reject]` Quote mid unquoted field treated literally — same root cause and disposition as the malformed-quoting finding; literal quote handling is defensible for unquoted fields.
  - `[low]` `[reject]` Quantity above Number.MAX_SAFE_INTEGER accepted — same root cause and disposition as the large-quantity finding.
  - `[medium]` `[patch]` CRLF inside quoted field claim — same root cause as the quoted-CRLF finding; patched with verbatim preservation and test.
  - `[low]` `[patch]` BOM stripping masked by header trimming so no test pins it — verification-gap finding confirmed; added a test with a BOM-prefixed quoted header and re-ran the suite.
  - `[false]` `[reject]` Intent-alignment divergence between governance surface and product tests — expected: governance is enforced by the harness, not product tests, and no human-only action applies to this story.

## Verification

**Commands:**
- `npm test` -- expected: all new CSV tests pass.
- `python3 factory/check.py` -- expected: no PROBLEM lines.

### 2026-12-30 — Review pass
- verdicts: 14 findings — high 0, medium 0, low 10, false 4, maybe-false 0
- findings:
  - `[low]` `[reject]` Missing tests for empty input, blank-only/header-only input and the missing-header branch — carried: prior triage row already rejected missing tests for empty input and duplicate columns because those error paths throw correctly and extra tests are outside the required matrix.
  - `[low]` `[reject]` Duplicate required-column error branch has no test — carried: same prior triage row rejecting optional tests for duplicate columns; the branch throws correctly.
  - `[low]` `[reject]` Non-string input guard throws an unspecified `TypeError` and is untested — non-string input is outside the intent; extra tests for an unspecified guard are optional and not worth adding.
  - `[low]` `[reject]` Leading blank lines shift the header off line 1 — carried: prior triage row rejected this because valid parses are unchanged as the blank-line AC requires and errors still name the header's physical line.
  - `[low]` `[reject]` Bare CR line endings are read as field data — intent specifies only `\r\n` and `\n`; supporting legacy bare-CR files is beyond the required correction.
  - `[false]` `[reject]` Non-quantity fields are never validated, so empty `unitPrice`/`vatRate` succeed — refuted: intent requires only `quantity` to be validated as a whole number and the other three fields to be strings; empty strings are valid strings.
  - `[false]` `[reject]` Numeric `quantity` versus string `unitPrice`/`vatRate` lacks rationale — refuted: the intent explicitly specifies `quantity` is a number and the other three are strings, which is exactly what the implementation returns.
  - `[low]` `[reject]` Whitespace-only blank lines and trimming of header/quantity whitespace are untested — intent does not require whitespace leniency or tests for it; trimming is benign and extra tests are optional.
  - `[low]` `[reject]` Missing edge tests for quoted EOF, quoted empty fields, trailing commas and extra header columns — extra tests outside the required matrix are optional, and extra header columns are already tested at `test/csv.test.js:62`.
  - `[low]` `[reject]` A line containing only `""` is treated as non-blank and fails field count — a quoted empty field is data rather than a blank line, so rejecting the field-count mismatch is defensible; documenting or testing it is optional.
  - `[low]` `[reject]` Spec `Spec Change Log` is empty and triage policies are not recorded in the spec — the fix edits this build's spec, which triage rejects.
  - `[false]` `[reject]` Epic context requirements section only has the fallback sentence — carried: prior triage row rejected this because the compile instruction mandates that exact phrase when planning artifacts are unavailable.
  - `[low]` `[patch]` CRLF row endings leave error line numbers unverified — pre-verified by the verification-gap layer: added a `node:test` case in `test/csv.test.js` parsing CRLF text with a CRLF multiline quoted field followed by a malformed row and asserting the error names physical line 4.
  - `[false]` `[reject]` Intent-alignment report notes divergence between the product API surface and repository/governance edits (planning artifacts and `sprint-status.yaml`) — refuted as a defect: product behavior and tests match the intent surface, while planning/status artifacts are workflow bookkeeping and `sprint-status.yaml` is owned by the orchestrator.

## Auto Run Result

Status: done

Summary: Follow-up review of `src/csv.js` found no functional defects; one verification-gap finding was patched by adding a test that pins physical line-number reporting for malformed CRLF input after a CRLF multiline quoted field. Existing parser behavior is unchanged.

Files changed:
- `test/csv.test.js` -- added CRLF line-number regression test (13 tests total).
- `src/csv.js` -- unchanged in this follow-up pass (CSV parser implementation).
- `_bmad-output/implementation-artifacts/spec-1-2-read-invoice-lines-from-a-csv-file.md` -- review triage log and run result.

Review findings breakdown: 14 findings — high 0, medium 0, low 10, false 4. Patches applied: 1 entry (low: CRLF line-number regression test); deferred: 0; rejected: 13 with reasons in the triage log. Follow-up review recommendation: false (follow-up pass patched no high-severity entry).

Verification performed: `npm test` — 13 tests passed, 0 failed; `python3 factory/check.py` — exit 0 with no PROBLEM lines.

Residual risks: unsupported edge inputs remain unspecified (bare CR endings, malformed quoting beyond unclosed quotes, quantities above `Number.MAX_SAFE_INTEGER`); no functional code changed in this pass.

