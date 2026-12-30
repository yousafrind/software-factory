const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const AMOUNT_RE = /^(-)?(\d+)(?:\.(\d+))?$/;
const DAY_MS = 86400000;

function parseDate(value, label) {
  if (typeof value !== "string") {
    throw new RangeError(`Invalid date for ${label}: expected strict YYYY-MM-DD`);
  }
  const match = DATE_RE.exec(value);
  if (!match) {
    throw new RangeError(`Invalid date for ${label}: "${value}" is not YYYY-MM-DD`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new RangeError(`Invalid date for ${label}: "${value}" does not exist`);
  }
  return date.getTime();
}

function parseCents(value, label) {
  if (typeof value !== "string") {
    throw new RangeError(`Invalid amount for ${label}: expected a decimal string`);
  }
  const match = AMOUNT_RE.exec(value);
  if (!match) {
    throw new RangeError(`Invalid amount for ${label}: "${value}"`);
  }
  const negative = match[1] === "-";
  const whole = BigInt(match[2]);
  const fraction = match[3] ?? "";
  const padded = (fraction + "00").slice(0, 2);
  let cents = whole * 100n + BigInt(padded);
  const nextDigit = fraction.length > 2 ? Number(fraction[2]) : 0;
  if (nextDigit >= 5) {
    cents += 1n;
  }
  return negative ? -cents : cents;
}

function formatCents(cents) {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const fraction = (abs % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

const GROUP_NAMES = ["current", "days1to30", "days31to60", "days61to90", "over90"];

export function ageInvoices(invoices, today) {
  const todayMs = parseDate(today, "today");
  const groups = {};
  for (const name of GROUP_NAMES) {
    groups[name] = { entries: [], cents: 0n };
  }

  const list = Array.isArray(invoices) ? invoices : [];
  for (let index = 0; index < list.length; index += 1) {
    const invoice = list[index];
    if (!invoice || invoice.paid === true) {
      continue;
    }
    const number = invoice.number;
    const dueMs = parseDate(invoice.dueDate, `invoice ${number}`);
    const cents = parseCents(invoice.amount, `invoice ${number}`);
    const daysLate = Math.round((todayMs - dueMs) / DAY_MS);

    let groupName;
    if (daysLate <= 0) {
      groupName = "current";
    } else if (daysLate <= 30) {
      groupName = "days1to30";
    } else if (daysLate <= 60) {
      groupName = "days31to60";
    } else if (daysLate <= 90) {
      groupName = "days61to90";
    } else {
      groupName = "over90";
    }

    groups[groupName].entries.push({ number, daysLate, index });
    groups[groupName].cents += cents;
  }

  const result = {};
  for (const name of GROUP_NAMES) {
    const { entries, cents } = groups[name];
    entries.sort((a, b) => b.daysLate - a.daysLate || a.index - b.index);
    result[name] = {
      total: formatCents(cents),
      invoices: entries.map((entry) => entry.number),
    };
  }
  return result;
}
