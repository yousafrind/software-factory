import test from "node:test";
import assert from "node:assert/strict";
import { parseLines } from "../src/csv.js";

test("parses header columns in any order", () => {
  const text = [
    "vatRate,description,unitPrice,quantity",
    "20,Consulting,100.00,2",
    "5,Design,50,1",
  ].join("\n");

  assert.deepEqual(parseLines(text), [
    { description: "Consulting", quantity: 2, unitPrice: "100.00", vatRate: "20" },
    { description: "Design", quantity: 1, unitPrice: "50", vatRate: "5" },
  ]);
});

test("handles quoted fields with commas, newlines and doubled quotes", () => {
  const text = [
    'description,quantity,unitPrice,vatRate',
    '"Widget, large",1,"10.00",20',
    '"Multi',
    'line",2,"3.50",5',
    '"Say ""hello""",3,"4.00",0',
  ].join("\n");

  assert.deepEqual(parseLines(text), [
    { description: "Widget, large", quantity: 1, unitPrice: "10.00", vatRate: "20" },
    { description: "Multi\nline", quantity: 2, unitPrice: "3.50", vatRate: "5" },
    { description: 'Say "hello"', quantity: 3, unitPrice: "4.00", vatRate: "0" },
  ]);
});

test("handles BOM, CRLF and blank lines like clean input", () => {
  const clean = [
    "description,quantity,unitPrice,vatRate",
    "Widget,1,10.00,20",
    "Service,2,5.00,5",
  ].join("\n");

  const messy = "\uFEFFdescription,quantity,unitPrice,vatRate\r\n\r\nWidget,1,10.00,20\r\n\r\nService,2,5.00,5\r\n";

  assert.deepEqual(parseLines(messy), parseLines(clean));
});

test("strips a leading BOM before parsing quoted header fields", () => {
  const text = '\uFEFF"description","quantity","unitPrice","vatRate"\r\n"Widget",1,"10.00",20\r\n';

  assert.deepEqual(parseLines(text), [
    { description: "Widget", quantity: 1, unitPrice: "10.00", vatRate: "20" },
  ]);
});

test("preserves CRLF inside quoted fields verbatim", () => {
  const text = 'description,quantity,unitPrice,vatRate\r\n"Multi\r\nline",1,10.00,20\r\n';

  assert.deepEqual(parseLines(text), [
    { description: "Multi\r\nline", quantity: 1, unitPrice: "10.00", vatRate: "20" },
  ]);
});

test("rejects extra header columns naming the header line", () => {
  const text = ["description,quantity,unitPrice,vatRate,notes", "Widget,1,10.00,20,hi"].join("\n");

  assert.throws(() => parseLines(text), (error) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /line 1\b/);
    return true;
  });
});

test("errors on a missing required column naming line 1", () => {
  const text = ["description,quantity,unitPrice", "Widget,1,10.00"].join("\n");

  assert.throws(() => parseLines(text), (error) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /line 1\b/);
    return true;
  });
});

test("errors on wrong field count naming the row start line", () => {
  const fewer = [
    "description,quantity,unitPrice,vatRate",
    "Widget,1,10.00,20",
    "Broken,2,5.00",
  ].join("\n");

  assert.throws(() => parseLines(fewer), (error) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /line 3\b/);
    return true;
  });

  const more = [
    "description,quantity,unitPrice,vatRate",
    "Widget,1,10.00,20,extra",
  ].join("\n");

  assert.throws(() => parseLines(more), (error) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /line 2\b/);
    return true;
  });
});

test("errors on unclosed quote naming the row start line", () => {
  const text = [
    "description,quantity,unitPrice,vatRate",
    "Widget,1,10.00,20",
    '"Never closed,2,5.00,5',
  ].join("\n");

  assert.throws(() => parseLines(text), (error) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /line 3\b/);
    return true;
  });
});

test("counts physical lines including multiline quotes and blank lines in errors", () => {
  const text = [
    "description,quantity,unitPrice,vatRate",
    '"Two',
    'lines",1,10.00,20',
    "",
    '"Three',
    "lines",
    'too",2,5.00,5',
    "Bad,1.5,3.00,5",
  ].join("\n");

  assert.throws(() => parseLines(text), (error) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /line 8\b/);
    return true;
  });
});

test("reports physical line numbers for malformed CRLF input after multiline quoted fields", () => {
  const text = [
    "description,quantity,unitPrice,vatRate",
    '"Multi',
    'line",1,10.00,20',
    "Bad,1.5,3.00,5",
  ].join("\r\n");

  assert.throws(() => parseLines(text), (error) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /line 4\b/);
    return true;
  });
});

test("rejects fractional, non-numeric and negative quantities with line numbers", () => {
  for (const bad of ["1.5", "abc", "-1"]) {
    const text = [
      "description,quantity,unitPrice,vatRate",
      "Widget,1,10.00,20",
      `Bad,${bad},5.00,5`,
    ].join("\n");

    assert.throws(() => parseLines(text), (error) => {
      assert.ok(error instanceof Error);
      assert.match(error.message, /line 3\b/);
      return true;
    });
  }
});

test("quantity is a number and other fields remain strings", () => {
  const rows = parseLines("description,quantity,unitPrice,vatRate\nWidget,2,10.50,20\n");

  assert.equal(rows.length, 1);
  assert.equal(typeof rows[0].description, "string");
  assert.equal(typeof rows[0].quantity, "number");
  assert.equal(typeof rows[0].unitPrice, "string");
  assert.equal(typeof rows[0].vatRate, "string");
});
