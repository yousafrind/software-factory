# Epic 1 Context: Work with invoices

<!-- Generated from planning artifacts. Regenerate with compile-epic-context if planning docs change. -->

## Goal

Enable small business owners to work with invoices in a small JavaScript library: total invoices with correct per-rate VAT, read invoice lines from CSV text instead of retyping them, and group unpaid invoices by how overdue they are so they know whom to chase first. Each story stands alone and delivers one usable capability.

## Stories

- Story 1.1: Total an invoice
- Story 1.2: Read invoice lines from a CSV file
- Story 1.3: Show how late unpaid invoices are

## Requirements & Constraints

Only the epics file was available in planning artifacts; no separate PRD, architecture, or UX documents were present.

- Runtime: Node 24, ES modules, built-in `node:test`, no dependencies.
- Code lives in `src/`, tests in `test/`.
- Money is passed in and out as decimal strings such as `"19.99"`, never floating point numbers.
