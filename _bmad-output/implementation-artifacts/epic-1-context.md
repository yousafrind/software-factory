# Epic 1 Context: Work with invoices

<!-- Generated from planning artifacts. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Give small business owners a dependency-free JavaScript library for everyday invoice work: total an invoice with VAT calculated per rate, read invoice lines from CSV text, and group unpaid invoices by how overdue they are so the owner knows whom to chase first. This epic establishes the core library modules and conventions that the rest of the product builds on.

## Stories

- Story 1.1: Total an invoice
- Story 1.2: Read invoice lines from a CSV file
- Story 1.3: Show how late unpaid invoices are

## Requirements & Constraints

- Money is passed in and out as decimal strings such as `"19.99"`, never as floating point numbers.
- Validation failures must fail loudly with descriptive errors (e.g. `RangeError` for invalid input, `Error` for malformed CSV) rather than silently coercing values.
- VAT is calculated on the net sum per rate and rounded half up to the cent, not line by line.
- Results must be deterministic regardless of host time zone or daylight saving changes.
- Add or update tests for every story; `npm test` must pass without weakening existing tests.

## Technical Decisions

- Runtime: Node 24 with ES modules.
- Testing: `node:test` built-in runner, no test framework dependency.
- No third-party dependencies; prefer the standard library.
- Source code lives in `src/`; tests live in `test/`.
- Modules are exported directly (for example `src/totals.js`, `src/csv.js`, `src/ageing.js`) with pure functions taking plain data in and returning plain data out.

## Cross-Story Dependencies

- Each story stands alone; no story in this epic requires another story's implementation to be completed first.
