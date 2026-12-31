import test from "node:test";
import assert from "node:assert/strict";
import { totalInvoice } from "../src/totals.js";

test("totals mixed VAT rates", () => {
  const result = totalInvoice([
    { quantity: 2, unitPrice: "19.99", vatRate: "20" },
    { quantity: 1, unitPrice: "5.00", vatRate: "0" },
  ]);
  assert.deepEqual(result, {
    net: "44.98",
    vat: "8.00",
    gross: "52.98",
    vatByRate: { "0": "0.00", "20": "8.00" },
  });
});

test("rounds VAT once on the rate's summed net", () => {
  const lines = [
    { quantity: 1, unitPrice: "0.33", vatRate: "10" },
    { quantity: 1, unitPrice: "0.33", vatRate: "10" },
    { quantity: 1, unitPrice: "0.33", vatRate: "10" },
  ];
  const result = totalInvoice(lines);
  assert.equal(result.net, "0.99");
  assert.equal(result.vat, "0.10");
  assert.equal(result.vatByRate["10"], "0.10");
});

test("rounds half up to the cent", () => {
  const result = totalInvoice([{ quantity: 1, unitPrice: "0.10", vatRate: "17.5" }]);
  assert.equal(result.vat, "0.02");
  assert.equal(result.vatByRate["17.5"], "0.02");
});

test("rounds VAT below half a cent down", () => {
  const result = totalInvoice([{ quantity: 1, unitPrice: "0.10", vatRate: "24" }]);
  assert.equal(result.vat, "0.02");
  assert.equal(result.vatByRate["24"], "0.02");
});

test("rounds VAT per canonical rate rather than once on the aggregate", () => {
  const result = totalInvoice([
    { quantity: 1, unitPrice: "0.04", vatRate: "10" },
    { quantity: 1, unitPrice: "0.02", vatRate: "20" },
  ]);
  assert.deepEqual(result, {
    net: "0.06",
    vat: "0.00",
    gross: "0.06",
    vatByRate: { "10": "0.00", "20": "0.00" },
  });
});

test("treats equal rates in different forms as one rate", () => {
  const result = totalInvoice([
    { quantity: 1, unitPrice: "10.00", vatRate: "20" },
    { quantity: 1, unitPrice: "10.00", vatRate: "20.0" },
  ]);
  assert.deepEqual(result, {
    net: "20.00",
    vat: "4.00",
    gross: "24.00",
    vatByRate: { "20": "4.00" },
  });
  assert.deepEqual(Object.keys(result.vatByRate), ["20"]);
});

test("canonicalises rate keys to their shortest form", () => {
  const result = totalInvoice([
    { quantity: 1, unitPrice: "10.00", vatRate: "020.00" },
    { quantity: 1, unitPrice: "10.00", vatRate: "0.0" },
  ]);
  assert.deepEqual(result.vatByRate, { "0": "0.00", "20": "2.00" });
});

test("totals an empty list", () => {
  assert.deepEqual(totalInvoice([]), {
    net: "0.00",
    vat: "0.00",
    gross: "0.00",
    vatByRate: {},
  });
});

test("rejects invalid prices naming the line and field", () => {
  for (const unitPrice of ["1.234", "-1.00", "abc", "", "1.", ".50"]) {
    assert.throws(
      () => totalInvoice([{ quantity: 1, unitPrice, vatRate: "20" }]),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /line 1/i);
        assert.match(error.message, /unitPrice/);
        return true;
      },
    );
  }
});

test("rejects invalid rates naming the line and field", () => {
  for (const vatRate of ["-5", "abc", "", "1.2.3"]) {
    assert.throws(
      () =>
        totalInvoice([
          { quantity: 1, unitPrice: "1.00", vatRate: "20" },
          { quantity: 1, unitPrice: "1.00", vatRate },
        ]),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /line 2/i);
        assert.match(error.message, /vatRate/);
        return true;
      },
    );
  }
});

test("rejects invalid quantities naming the line and field", () => {
  for (const quantity of [0, -1, 1.5, Number.NaN, "2"]) {
    assert.throws(
      () => totalInvoice([{ quantity, unitPrice: "1.00", vatRate: "20" }]),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /line 1/i);
        assert.match(error.message, /quantity/);
        return true;
      },
    );
  }
});

test("rejects non-array lines", () => {
  for (const lines of [null, undefined, {}, "lines", 42]) {
    assert.throws(
      () => totalInvoice(lines),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /array/i);
        return true;
      },
    );
  }
});

test("keeps large amounts exact beyond the safe integer range", () => {
  const result = totalInvoice([
    { quantity: 3, unitPrice: "9999999999999999.99", vatRate: "0" },
  ]);
  assert.equal(result.net, "29999999999999999.97");
  assert.equal(result.vat, "0.00");
  assert.equal(result.gross, "29999999999999999.97");
});

test("accepts safe integer quantities and rejects infinite ones", () => {
  const result = totalInvoice([
    { quantity: Number.MAX_SAFE_INTEGER, unitPrice: "0.01", vatRate: "0" },
  ]);
  assert.equal(result.net, "90071992547409.91");
  assert.equal(result.gross, "90071992547409.91");
  for (const quantity of [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    assert.throws(
      () => totalInvoice([{ quantity, unitPrice: "1.00", vatRate: "20" }]),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /line 1/i);
        assert.match(error.message, /quantity/);
        return true;
      },
    );
  }
});

test("rejects malformed rates and canonicalises unusual valid forms", () => {
  const valid = { quantity: 1, unitPrice: "1.00", vatRate: "20" };
  for (const vatRate of ["1.", ".5", "1e2", "19,99", " 20", "20 "]) {
    assert.throws(
      () => totalInvoice([valid, { ...valid, vatRate }]),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /line 2/i);
        assert.match(error.message, /vatRate/);
        return true;
      },
    );
  }
  const result = totalInvoice([
    { quantity: 1, unitPrice: "10.00", vatRate: "000.000" },
    { quantity: 1, unitPrice: "10.00", vatRate: "00.50" },
  ]);
  assert.deepEqual(result.vatByRate, { "0": "0.00", "0.5": "0.05" });
  assert.deepEqual(Object.keys(result.vatByRate), ["0", "0.5"]);
});

test("rejects non-object lines naming the line", () => {
  const valid = { quantity: 1, unitPrice: "1.00", vatRate: "20" };
  for (const line of [null, undefined, 42, "line"]) {
    assert.throws(
      () => totalInvoice([valid, line]),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /line 2/i);
        return true;
      },
    );
  }
});

test("rejects lines with missing fields naming the line and field", () => {
  const cases = [
    [{}, /quantity/],
    [{ quantity: 1 }, /unitPrice/],
    [{ quantity: 1, unitPrice: "1.00" }, /vatRate/],
  ];
  for (const [line, field] of cases) {
    assert.throws(
      () => totalInvoice([{ quantity: 1, unitPrice: "1.00", vatRate: "20" }, line]),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /line 2/i);
        assert.match(error.message, field);
        return true;
      },
    );
  }
});

test("rejects non-string prices and rates naming the line and field", () => {
  for (const unitPrice of [5, null]) {
    assert.throws(
      () => totalInvoice([{ quantity: 1, unitPrice, vatRate: "20" }]),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /line 1/i);
        assert.match(error.message, /unitPrice/);
        return true;
      },
    );
  }
  for (const vatRate of [5, null]) {
    assert.throws(
      () => totalInvoice([{ quantity: 1, unitPrice: "1.00", vatRate }]),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /line 1/i);
        assert.match(error.message, /vatRate/);
        return true;
      },
    );
  }
});

test("accepts valid prices with fewer than two decimals or leading zeros", () => {
  const result = totalInvoice([
    { quantity: 1, unitPrice: "5", vatRate: "0" },
    { quantity: 2, unitPrice: "5.5", vatRate: "0" },
    { quantity: 1, unitPrice: "01.00", vatRate: "0" },
    { quantity: 1, unitPrice: "0", vatRate: "0" },
  ]);
  assert.deepEqual(result, {
    net: "17.00",
    vat: "0.00",
    gross: "17.00",
    vatByRate: { "0": "0.00" },
  });
});

test("accepts arbitrary-precision rates and groups canonical forms", () => {
  const result = totalInvoice([
    { quantity: 1, unitPrice: "100.00", vatRate: "12.25" },
    { quantity: 1, unitPrice: "10000.00", vatRate: "0.0001" },
    { quantity: 1, unitPrice: "100.00", vatRate: "020.50" },
    { quantity: 1, unitPrice: "100.00", vatRate: "20.5" },
  ]);
  assert.deepEqual(result, {
    net: "10300.00",
    vat: "53.26",
    gross: "10353.26",
    vatByRate: { "0.0001": "0.01", "12.25": "12.25", "20.5": "41.00" },
  });
});

test("rejects invalid prices and quantities on later lines", () => {
  const valid = { quantity: 1, unitPrice: "1.00", vatRate: "20" };
  assert.throws(
    () => totalInvoice([valid, valid, { ...valid, unitPrice: "-1.00" }]),
    (error) => {
      assert.ok(error instanceof RangeError);
      assert.match(error.message, /line 3/i);
      assert.match(error.message, /unitPrice/);
      return true;
    },
  );
  assert.throws(
    () => totalInvoice([valid, valid, { ...valid, quantity: 0 }]),
    (error) => {
      assert.ok(error instanceof RangeError);
      assert.match(error.message, /line 3/i);
      assert.match(error.message, /quantity/);
      return true;
    },
  );
});

test("rounds an exact half-cent tie up", () => {
  const result = totalInvoice([{ quantity: 1, unitPrice: "0.10", vatRate: "25" }]);
  assert.equal(result.vat, "0.03");
  assert.equal(result.vatByRate["25"], "0.03");
});

test("rejects sparse array holes and unsafe integer quantities", () => {
  const valid = { quantity: 1, unitPrice: "1.00", vatRate: "20" };
  const sparse = [valid];
  sparse[2] = valid;
  assert.throws(
    () => totalInvoice(sparse),
    (error) => {
      assert.ok(error instanceof RangeError);
      assert.match(error.message, /line 2/i);
      return true;
    },
  );
  assert.throws(
    () => totalInvoice([{ ...valid, quantity: Number.MAX_SAFE_INTEGER + 1 }]),
    (error) => {
      assert.ok(error instanceof RangeError);
      assert.match(error.message, /line 1/i);
      assert.match(error.message, /quantity/);
      return true;
    },
  );
});
