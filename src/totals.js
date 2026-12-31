const PRICE_PATTERN = /^\d+(?:\.\d+)?$/;
const RATE_PATTERN = /^\d+(?:\.\d+)?$/;

function fail(position, field, detail) {
  throw new RangeError(`Line ${position}: invalid ${field}${detail ? ` (${detail})` : ""}`);
}

function parsePrice(value, position) {
  if (typeof value !== "string" || !PRICE_PATTERN.test(value)) {
    fail(position, "unitPrice", "expected a non-negative decimal string");
  }
  const [integerPart, fractionPart = ""] = value.split(".");
  if (fractionPart.length > 2) {
    fail(position, "unitPrice", "more than two decimal places");
  }
  return BigInt(integerPart) * 100n + BigInt(fractionPart.padEnd(2, "0"));
}

function canonicalRate(value, position) {
  if (typeof value !== "string" || !RATE_PATTERN.test(value)) {
    fail(position, "vatRate", "expected a non-negative decimal string");
  }
  let [integerPart, fractionPart = ""] = value.split(".");
  integerPart = integerPart.replace(/^0+(?=\d)/, "");
  fractionPart = fractionPart.replace(/0+$/, "");
  return fractionPart.length > 0 ? `${integerPart}.${fractionPart}` : integerPart;
}

function parseRate(canonical) {
  const [integerPart, fractionPart = ""] = canonical.split(".");
  return {
    numerator: BigInt(integerPart + fractionPart),
    scale: fractionPart.length,
  };
}

function parseQuantity(value, position) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
    fail(position, "quantity", "expected a whole number above zero");
  }
  return BigInt(value);
}

function roundHalfUp(numerator, denominator) {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  return remainder * 2n >= denominator ? quotient + 1n : quotient;
}

function formatCents(cents) {
  const whole = cents / 100n;
  const fraction = cents % 100n;
  return `${whole}.${fraction.toString().padStart(2, "0")}`;
}

export function totalInvoice(lines) {
  if (!Array.isArray(lines)) {
    throw new RangeError("lines: expected an array");
  }

  const rateGroups = new Map();

  for (let index = 0; index < lines.length; index += 1) {
    const position = index + 1;
    const line = lines[index];
    if (line === null || typeof line !== "object") {
      throw new RangeError(`Line ${position}: invalid line`);
    }

    const quantity = parseQuantity(line.quantity, position);
    const unitPriceCents = parsePrice(line.unitPrice, position);
    const rateKey = canonicalRate(line.vatRate, position);

    const group = rateGroups.get(rateKey) ?? { netCents: 0n };
    group.netCents += quantity * unitPriceCents;
    rateGroups.set(rateKey, group);
  }

  let totalNetCents = 0n;
  let totalVatCents = 0n;
  const vatByRate = {};

  for (const [rateKey, group] of rateGroups) {
    const { numerator, scale } = parseRate(rateKey);
    const denominator = 100n * 10n ** BigInt(scale);
    const vatCents = roundHalfUp(group.netCents * numerator, denominator);

    totalNetCents += group.netCents;
    totalVatCents += vatCents;
    vatByRate[rateKey] = formatCents(vatCents);
  }

  return {
    net: formatCents(totalNetCents),
    vat: formatCents(totalVatCents),
    gross: formatCents(totalNetCents + totalVatCents),
    vatByRate,
  };
}
