import type { SpreadsheetStructuredData } from "../types/skydive";

export function parseCsvToRows(csvText: string): Array<Array<string | number>> {
  const rows: Array<Array<string | number>> = [];
  let row: Array<string | number> = [];
  let current = "";
  let inQuotes = false;

  const pushCell = () => {
    const trimmed = current.trim();
    if (trimmed !== "" && !Number.isNaN(Number(trimmed)) && !/^0\d+/.test(trimmed)) {
      row.push(Number(trimmed));
    } else {
      row.push(current);
    }
    current = "";
  };

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        pushCell();
      } else if (ch === "\n") {
        pushCell();
        if (row.some((c) => String(c).length > 0)) {
          rows.push(row);
        }
        row = [];
      } else if (ch !== "\r") {
        current += ch;
      }
    }
  }
  pushCell();
  if (row.some((c) => String(c).length > 0)) {
    rows.push(row);
  }
  return rows;
}

export function rowsToCsv(rows: Array<Array<string | number>>): string {
  return rows
    .map((r) =>
      r
        .map((cell) => {
          const str = String(cell ?? "");
          if (/[",\n\r]/.test(str)) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        })
        .join(",")
    )
    .join("\n");
}

export function parseContentToSpreadsheetData(
  content: string,
  defaultSheetName = "Sheet1"
): SpreadsheetStructuredData {
  const trimmed = content.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as SpreadsheetStructuredData;
      if (parsed && parsed.kind === "spreadsheet" && Array.isArray(parsed.sheets)) {
        return parsed;
      }
    } catch {
      // Fallback to CSV parsing
    }
  }
  return {
    kind: "spreadsheet",
    sheets: [
      {
        name: defaultSheetName,
        rows: parseCsvToRows(content),
      },
    ],
  };
}

export async function generateXlsxBlob(
  content: string,
  structured?: SpreadsheetStructuredData
): Promise<Blob> {
  const XLSX = await import("xlsx");
  const data = structured || parseContentToSpreadsheetData(content);
  const workbook = XLSX.utils.book_new();
  const sheets = data.sheets.length > 0 ? data.sheets : [{ name: "Sheet1", rows: [] }];

  for (const sheet of sheets) {
    const safeName = (sheet.name || "Sheet1").slice(0, 31).replace(/[\\/?*[\]]/g, "_");
    const ws = XLSX.utils.aoa_to_sheet(sheet.rows);
    XLSX.utils.book_append_sheet(workbook, ws, safeName);
  }

  const arrayBuffer = XLSX.write(workbook, {
    bookType: "xlsx",
    type: "array",
  }) as ArrayBuffer;

  return new Blob([arrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

export function generateCsvBlob(
  content: string,
  structured?: SpreadsheetStructuredData
): Blob {
  const csv =
    structured && structured.sheets[0]
      ? rowsToCsv(structured.sheets[0].rows)
      : content;
  return new Blob([csv], { type: "text/csv;charset=utf-8" });
}
