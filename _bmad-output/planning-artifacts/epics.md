# Invoice tools: epics and stories

A small JavaScript library that shows the factory at work. It uses Node 24, ES modules, `node:test`
and no dependencies. Code goes in `src/`, tests in `test/`. Each story stands alone.
Money is passed in and out as decimal strings such as `"19.99"`, never as floating point numbers.

## Epic 1: Work with invoices

### Story 1.1: Total an invoice

As a small business owner,
I want an invoice totalled with VAT for each rate,
So that I can send a correct bill.

**Acceptance Criteria:**

**Given** `src/totals.js` exports `totalInvoice(lines)`, where a line is `{ quantity, unitPrice, vatRate }`,
`quantity` is a whole number above zero, and `unitPrice` and `vatRate` are strings such as `"19.99"` and `"17.5"` (percent)
**When** I total two of `"19.99"` at `"20"` and one of `"5.00"` at `"0"`
**Then** I get `{ net: "44.98", vat: "8.00", gross: "52.98", vatByRate: { "0": "0.00", "20": "8.00" } }`

**Given** several lines with the same rate
**When** I total them
**Then** VAT is worked out once on that rate's net sum and rounded half up to the cent, not line by line
**And** three lines of one `"0.33"` at `"10"` give VAT `"0.10"`
**And** one line of `"0.10"` at `"17.5"` gives VAT `"0.02"`
**And** rates that are equal in value, such as `"20"` and `"20.0"`, are one rate, shown in its shortest form

**Given** an empty list
**When** I total it
**Then** every amount is `"0.00"` and `vatByRate` is empty

**Given** a price with more than two decimals, a negative price or rate, or a quantity that is not a whole number above zero
**When** I total it
**Then** a `RangeError` names the line by its position, counting from 1, and the field

### Story 1.2: Read invoice lines from a CSV file

As a small business owner,
I want invoice lines read from CSV text,
So that I don't type them again.

**Acceptance Criteria:**

**Given** `src/csv.js` exports `parseLines(text)` and the first row is the header `description,quantity,unitPrice,vatRate`, in any column order
**When** I parse the text
**Then** I get one object per row, with `quantity` as a number and the other fields as strings

**Given** a quoted field containing commas, line breaks or doubled quotes (`""`)
**When** I parse it
**Then** the field comes back exactly as written, without the outer quotes and with `""` read as `"`

**Given** Windows line endings, a byte order mark at the start, or blank lines
**When** I parse the text
**Then** they do not change the result

**Given** a missing column, a row with the wrong number of fields, an unclosed quote, or a quantity that is not a whole number
**When** I parse the text
**Then** an `Error` gives the line number in the file where that row starts, counting the header as line 1

### Story 1.3: Show how late unpaid invoices are

As a small business owner,
I want unpaid invoices grouped by how late they are,
So that I know whom to chase first.

**Acceptance Criteria:**

**Given** `src/ageing.js` exports `ageInvoices(invoices, today)`, where an invoice is `{ number, dueDate, amount, paid }`,
dates are `"YYYY-MM-DD"` strings and `amount` is a decimal string
**When** I age a list
**Then** I get `{ current, days1to30, days31to60, days61to90, over90 }`, each `{ total, invoices }`, where `total` is a decimal
string with two decimals and `invoices` lists the invoice numbers, most overdue first, keeping the input order for ties

**Given** an invoice due today or later
**When** I age it
**Then** it is in `current`

**Given** invoices 1, 30, 31, 60, 61, 90 and 91 days late
**When** I age them
**Then** each is in the group its name says, whatever time zone the computer uses and across daylight saving changes

**Given** a paid invoice
**When** I age the list
**Then** it is left out

**Given** a date that does not exist, such as `"2026-02-30"`, or one in another format
**When** I age the list
**Then** a `RangeError` names the invoice number, or `today` if that is the bad date
