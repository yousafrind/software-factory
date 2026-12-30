import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { ageInvoices } from "../src/ageing.js";

function invoice(number, dueDate, amount, paid = false) {
  return { number, dueDate, amount, paid };
}

test("returns all groups with zero totals and empty lists for an empty input", () => {
  assert.deepEqual(ageInvoices([], "2026-06-15"), {
    current: { total: "0.00", invoices: [] },
    days1to30: { total: "0.00", invoices: [] },
    days31to60: { total: "0.00", invoices: [] },
    days61to90: { total: "0.00", invoices: [] },
    over90: { total: "0.00", invoices: [] },
  });
});

test("places invoices due today or later in current", () => {
  const result = ageInvoices(
    [
      invoice("TODAY", "2026-06-15", "10.00"),
      invoice("LATER", "2026-07-01", "5.50"),
    ],
    "2026-06-15",
  );
  assert.deepEqual(result.current.invoices, ["TODAY", "LATER"]);
  assert.equal(result.current.total, "15.50");
  assert.deepEqual(result.days1to30.invoices, []);
});

test("places boundary lateness days in the right groups", () => {
  const dueDateFor = (daysLate) => {
    const base = Date.UTC(2026, 0, 1);
    const date = new Date(base - daysLate * 86400000);
    return date.toISOString().slice(0, 10);
  };
  const today = "2026-01-01";
  const result = ageInvoices(
    [
      invoice("D1", dueDateFor(1), "1.00"),
      invoice("D30", dueDateFor(30), "2.00"),
      invoice("D31", dueDateFor(31), "3.00"),
      invoice("D60", dueDateFor(60), "4.00"),
      invoice("D61", dueDateFor(61), "5.00"),
      invoice("D90", dueDateFor(90), "6.00"),
      invoice("D91", dueDateFor(91), "7.00"),
    ],
    today,
  );
  assert.deepEqual(result.days1to30.invoices, ["D30", "D1"]);
  assert.equal(result.days1to30.total, "3.00");
  assert.deepEqual(result.days31to60.invoices, ["D60", "D31"]);
  assert.equal(result.days31to60.total, "7.00");
  assert.deepEqual(result.days61to90.invoices, ["D90", "D61"]);
  assert.equal(result.days61to90.total, "11.00");
  assert.deepEqual(result.over90.invoices, ["D91"]);
  assert.equal(result.over90.total, "7.00");
  assert.deepEqual(result.current.invoices, []);
});

test("orders most overdue first and keeps input order for ties", () => {
  const result = ageInvoices(
    [
      invoice("A", "2026-06-05", "10.00"),
      invoice("B", "2026-05-20", "10.00"),
      invoice("C", "2026-06-05", "10.00"),
      invoice("D", "2026-05-20", "10.00"),
    ],
    "2026-06-15",
  );
  assert.deepEqual(result.days1to30.invoices, ["B", "D", "A", "C"]);
  assert.equal(result.days1to30.total, "40.00");
});

test("excludes paid invoices from groups and totals", () => {
  const result = ageInvoices(
    [
      invoice("UNPAID", "2026-06-10", "12.34", false),
      invoice("PAID", "2026-04-01", "99.99", true),
    ],
    "2026-06-15",
  );
  assert.deepEqual(result.days1to30.invoices, ["UNPAID"]);
  assert.equal(result.days1to30.total, "12.34");
  assert.deepEqual(result.days61to90.invoices, []);
  assert.equal(result.days61to90.total, "0.00");
});

test("sums amounts exactly as two-decimal strings", () => {
  const result = ageInvoices(
    [
      invoice("A", "2026-06-14", "0.10"),
      invoice("B", "2026-06-13", "0.20"),
      invoice("C", "2026-06-12", "0.07"),
    ],
    "2026-06-15",
  );
  assert.equal(result.days1to30.total, "0.37");

  const large = ageInvoices(
    [
      invoice("L1", "2026-06-14", "10000000000000000.01"),
      invoice("L2", "2026-06-13", "0.01"),
    ],
    "2026-06-15",
  );
  assert.equal(large.days1to30.total, "10000000000000000.02");
});

test("does not mutate the input list", () => {
  const invoices = [
    invoice("A", "2026-06-14", "1.00"),
    invoice("B", "2026-06-15", "2.00"),
  ];
  const copy = invoices.map((item) => ({ ...item }));
  ageInvoices(invoices, "2026-06-15");
  assert.deepEqual(invoices, copy);
});

test("does not mutate an input list that is not in due-date order", () => {
  const invoices = [
    invoice("LATER", "2026-06-15", "2.00"),
    invoice("EARLIER", "2026-06-14", "1.00"),
  ];
  const copy = invoices.map((item) => ({ ...item }));
  ageInvoices(invoices, "2026-06-15");
  assert.deepEqual(invoices, copy);
});

test("throws RangeError naming the invoice number for invalid due dates", () => {
  assert.throws(
    () =>
      ageInvoices(
        [
          invoice("INV-9", "2026-02-30", "10.00"),
          invoice("OK", "2026-06-15", "10.00"),
        ],
        "2026-06-15",
      ),
    (error) => error instanceof RangeError && /INV-9/.test(error.message),
  );
  assert.throws(
    () => ageInvoices([invoice("INV-10", "15/06/2026", "10.00")], "2026-06-15"),
    (error) => error instanceof RangeError && /INV-10/.test(error.message),
  );
});

test("keeps boundary groups stable across time zones and daylight saving changes", () => {
  const moduleUrl = new URL("../src/ageing.js", import.meta.url).href;
  const script = `
    import { ageInvoices } from ${JSON.stringify(moduleUrl)};
    const dueDateFor = (daysLate) => {
      const date = new Date(Date.UTC(2026, 0, 1) - daysLate * 86400000);
      return date.toISOString().slice(0, 10);
    };
    const result = ageInvoices([
      { number: "D1", dueDate: dueDateFor(1), amount: "1.00", paid: false },
      { number: "D30", dueDate: dueDateFor(30), amount: "1.00", paid: false },
      { number: "D31", dueDate: dueDateFor(31), amount: "1.00", paid: false },
      { number: "D60", dueDate: dueDateFor(60), amount: "1.00", paid: false },
      { number: "D61", dueDate: dueDateFor(61), amount: "1.00", paid: false },
      { number: "D90", dueDate: dueDateFor(90), amount: "1.00", paid: false },
      { number: "D91", dueDate: dueDateFor(91), amount: "1.00", paid: false },
    ], "2026-01-01");
    console.log(JSON.stringify({
      days1to30: result.days1to30.invoices,
      days31to60: result.days31to60.invoices,
      days61to90: result.days61to90.invoices,
      over90: result.over90.invoices,
      current: result.current.invoices,
    }));
  `;
  const child = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    env: { ...process.env, TZ: "America/New_York" },
    encoding: "utf8",
  });
  assert.equal(child.status, 0, child.stderr);
  assert.deepEqual(JSON.parse(child.stdout), {
    days1to30: ["D30", "D1"],
    days31to60: ["D60", "D31"],
    days61to90: ["D90", "D61"],
    over90: ["D91"],
    current: [],
  });
});

test("handles leap days and rejects non-existent leap days", () => {
  const result = ageInvoices(
    [invoice("LEAP", "2024-02-29", "10.00")],
    "2024-03-01",
  );
  assert.deepEqual(result.days1to30.invoices, ["LEAP"]);
  assert.throws(
    () => ageInvoices([invoice("BAD-LEAP", "2025-02-29", "10.00")], "2025-03-01"),
    (error) => error instanceof RangeError && /BAD-LEAP/.test(error.message),
  );
});

test("throws RangeError naming the invoice number for a malformed amount", () => {
  assert.throws(
    () => ageInvoices([invoice("BAD-AMOUNT", "2026-06-14", "12.3.4")], "2026-06-15"),
    (error) => error instanceof RangeError && /BAD-AMOUNT/.test(error.message),
  );
});

test("throws RangeError naming the invoice number for a non-string amount", () => {
  assert.throws(
    () => ageInvoices([invoice("NUM-AMOUNT", "2026-06-14", 12.34)], "2026-06-15"),
    (error) => error instanceof RangeError && /NUM-AMOUNT/.test(error.message),
  );
});

test("computes overdue days in UTC across a date-line jump", () => {
  const moduleUrl = new URL("../src/ageing.js", import.meta.url).href;
  const script = `
    import { ageInvoices } from ${JSON.stringify(moduleUrl)};
    const result = ageInvoices([
      { number: "APIA", dueDate: "2011-12-05", amount: "1.00", paid: false },
    ], "2012-01-05");
    console.log(JSON.stringify({
      days1to30: result.days1to30.invoices,
      days31to60: result.days31to60.invoices,
    }));
  `;
  const child = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
    env: { ...process.env, TZ: "Pacific/Apia" },
    encoding: "utf8",
  });
  assert.equal(child.status, 0, child.stderr);
  assert.deepEqual(JSON.parse(child.stdout), {
    days1to30: [],
    days31to60: ["APIA"],
  });
});

test("throws RangeError naming today for an invalid today date", () => {
  assert.throws(
    () => ageInvoices([invoice("A", "2026-06-15", "10.00")], "2026-02-30"),
    (error) => error instanceof RangeError && /today/.test(error.message),
  );
  assert.throws(
    () => ageInvoices([invoice("A", "2026-06-15", "10.00")], "20260615"),
    (error) => error instanceof RangeError && /today/.test(error.message),
  );
});
