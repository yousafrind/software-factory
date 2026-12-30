const REQUIRED_COLUMNS = ["description", "quantity", "unitPrice", "vatRate"];

function parseRecords(text) {
  const records = [];
  let fields = [];
  let field = "";
  let quotedFields = [];
  let quoted = false;
  let inQuotes = false;
  let line = 1;
  let startLine = 1;
  let hasContent = false;

  const pushField = () => {
    fields.push(field);
    quotedFields.push(quoted);
    field = "";
    quoted = false;
  };

  const finishRecord = () => {
    pushField();
    records.push({ fields, quotedFields, line: startLine });
    fields = [];
    quotedFields = [];
    hasContent = false;
  };

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      hasContent = true;
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else if (ch === "\n") {
        field += "\n";
        line += 1;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && field === "") {
      inQuotes = true;
      quoted = true;
      hasContent = true;
    } else if (ch === ",") {
      hasContent = true;
      pushField();
    } else if (ch === "\n") {
      finishRecord();
      line += 1;
      startLine = line;
    } else if (ch === "\r" && text[i + 1] === "\n") {
      finishRecord();
      i += 1;
      line += 1;
      startLine = line;
    } else {
      field += ch;
      hasContent = true;
    }
  }

  if (inQuotes) {
    throw new Error(`line ${startLine}: unclosed quote`);
  }

  if (hasContent || fields.length > 0 || field.length > 0 || quoted) {
    finishRecord();
  }

  return records;
}

function isBlankRecord(record) {
  return (
    record.fields.length === 1 &&
    !record.quotedFields[0] &&
    record.fields[0].trim() === ""
  );
}

export function parseLines(text) {
  if (typeof text !== "string") {
    throw new TypeError("text must be a string");
  }

  const textWithoutBom = text.replace(/^\uFEFF/, "");
  const records = parseRecords(textWithoutBom).filter((record) => !isBlankRecord(record));

  if (records.length === 0) {
    throw new Error("line 1: missing header row");
  }

  const header = records[0];
  const headerNames = header.fields.map((name) => name.trim());
  const columnIndex = {};

  for (const column of REQUIRED_COLUMNS) {
    const indices = headerNames.reduce((found, name, index) => {
      if (name === column) found.push(index);
      return found;
    }, []);

    if (indices.length === 0) {
      throw new Error(`line ${header.line}: missing required column "${column}"`);
    }
    if (indices.length > 1) {
      throw new Error(`line ${header.line}: duplicate column "${column}"`);
    }
    columnIndex[column] = indices[0];
  }

  const extraColumn = headerNames.find((name) => !REQUIRED_COLUMNS.includes(name));
  if (extraColumn !== undefined || headerNames.length > REQUIRED_COLUMNS.length) {
    throw new Error(
      `line ${header.line}: unexpected extra column${extraColumn === undefined ? "" : ` "${extraColumn}"`}`
    );
  }

  const rows = [];

  for (let i = 1; i < records.length; i += 1) {
    const record = records[i];

    if (record.fields.length !== header.fields.length) {
      throw new Error(
        `line ${record.line}: expected ${header.fields.length} fields, got ${record.fields.length}`
      );
    }

    const rawQuantity = record.fields[columnIndex.quantity].trim();
    if (!/^\d+$/.test(rawQuantity)) {
      throw new Error(
        `line ${record.line}: invalid quantity "${record.fields[columnIndex.quantity]}"`
      );
    }

    rows.push({
      description: record.fields[columnIndex.description],
      quantity: Number(rawQuantity),
      unitPrice: record.fields[columnIndex.unitPrice],
      vatRate: record.fields[columnIndex.vatRate],
    });
  }

  return rows;
}
