import { google, type sheets_v4 } from "googleapis";
import { SHEET_TRACKING_HEADERS } from "@/lib/constants";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";

export function getServiceAccountEmail(): string {
  return process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() || "";
}

export function isGoogleSheetsConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() &&
      process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim()
  );
}

/**
 * Extracts the spreadsheetId from any Google Sheet URL (or accepts a raw ID).
 */
export function extractSpreadsheetId(urlOrId: string): string | null {
  const trimmed = urlOrId.trim();
  if (!trimmed) return null;

  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];

  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

/**
 * Converts a 0-based column index into an A1 column label (0 -> A, 25 -> Z, 26 -> AA).
 */
export function columnIndexToLetter(index: number): string {
  let result = "";
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

/**
 * Escapes sheet tab names for A1 ranges.
 */
function quoteTabName(tabName: string): string {
  return `'${tabName.replace(/'/g, "''")}'`;
}

let cachedSheetsClient: sheets_v4.Sheets | null = null;

export function getSheetsClient(): sheets_v4.Sheets {
  if (cachedSheetsClient) return cachedSheetsClient;

  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();

  if (!clientEmail || !rawKey) {
    throw new Error(
      "Google Service Account credentials are missing. Set GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY in .env."
    );
  }

  // Handle escaped `\n` newlines commonly stored in single-line env vars
  const privateKey = rawKey.replace(/\\n/g, "\n");

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: [SHEETS_SCOPE],
  });

  cachedSheetsClient = google.sheets({ version: "v4", auth });
  return cachedSheetsClient;
}

/**
 * Verifies Service Account access to a Google Sheet and returns spreadsheet metadata & tab names.
 */
export async function inspectSpreadsheet(spreadsheetId: string): Promise<{
  title: string;
  tabs: string[];
}> {
  const sheets = getSheetsClient();
  const res = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: "properties.title,sheets.properties.title",
  });

  const title = res.data.properties?.title || "Untitled Spreadsheet";
  const tabs = (res.data.sheets ?? [])
    .map((s) => s.properties?.title)
    .filter((t): t is string => Boolean(t));

  return { title, tabs };
}

/**
 * Fetches Row 1 headers and up to `sampleRows` preview rows from a worksheet tab.
 */
export async function getSheetHeadersAndSample(
  spreadsheetId: string,
  tabName: string,
  sampleRows = 3
): Promise<{ headers: string[]; sampleData: string[][] }> {
  const sheets = getSheetsClient();
  const endRow = 1 + sampleRows;
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${quoteTabName(tabName)}!1:${endRow}`,
    valueRenderOption: "FORMATTED_VALUE",
  });

  const values = res.data.values ?? [];
  const rawHeaders = values[0] ?? [];
  const headers = rawHeaders.map((h) => String(h ?? "").trim());
  const sampleData = values
    .slice(1)
    .map((row) => headers.map((_, idx) => String(row[idx] ?? "").trim()));

  return { headers, sampleData };
}

/**
 * Reads all rows (Row 1 headers + data rows starting at rowIndex = 2).
 */
export async function readAllSheetRows(
  spreadsheetId: string,
  tabName: string
): Promise<{
  headers: string[];
  rows: Array<{ sheetRowIndex: number; cells: string[] }>;
}> {
  const sheets = getSheetsClient();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: quoteTabName(tabName),
    valueRenderOption: "FORMATTED_VALUE",
  });

  const values = res.data.values ?? [];
  if (values.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = (values[0] ?? []).map((h) => String(h ?? "").trim());
  const rows: Array<{ sheetRowIndex: number; cells: string[] }> = [];

  for (let i = 1; i < values.length; i++) {
    const rawRow = values[i] ?? [];
    const cells = headers.map((_, colIdx) => String(rawRow[colIdx] ?? "").trim());
    // Skip completely empty rows
    if (cells.every((c) => c === "")) continue;
    rows.push({
      sheetRowIndex: i + 1, // 1-based Google Sheet row number
      cells,
    });
  }

  return { headers, rows };
}

/**
 * Ensures all dynamic ExamFlow tracking columns exist in Row 1 of the target sheet.
 * Returns a case-insensitive header -> 0-based column index map.
 */
export async function ensureTrackingColumns(
  spreadsheetId: string,
  tabName: string,
  existingHeaders: string[]
): Promise<{
  headers: string[];
  columnIndexMap: Map<string, number>;
}> {
  const headers = [...existingHeaders];
  const lowerSet = new Set(headers.map((h) => h.trim().toLowerCase()));
  const missing: string[] = [];

  for (const required of SHEET_TRACKING_HEADERS) {
    if (!lowerSet.has(required.toLowerCase())) {
      missing.push(required);
      headers.push(required);
      lowerSet.add(required.toLowerCase());
    }
  }

  if (missing.length > 0) {
    const startColIdx = existingHeaders.length;
    const endColIdx = headers.length - 1;
    const range = `${quoteTabName(tabName)}!${columnIndexToLetter(startColIdx)}1:${columnIndexToLetter(endColIdx)}1`;

    const sheets = getSheetsClient();
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range,
      valueInputOption: "RAW",
      requestBody: {
        values: [missing],
      },
    });
  }

  const columnIndexMap = new Map<string, number>();
  headers.forEach((h, idx) => {
    const key = h.trim().toLowerCase();
    if (key && !columnIndexMap.has(key)) {
      columnIndexMap.set(key, idx);
    }
  });

  return { headers, columnIndexMap };
}

/**
 * Updates specific named tracking columns for one or more rows using `values.batchUpdate`.
 * Resolves column letters dynamically from header names — never hardcodes column letters.
 */
export async function updateSheetTrackingCells(
  spreadsheetId: string,
  tabName: string,
  updates: Array<{
    sheetRowIndex: number;
    values: Record<string, string>;
  }>
): Promise<void> {
  if (updates.length === 0) return;

  const { headers } = await getSheetHeadersAndSample(spreadsheetId, tabName, 0);
  const { columnIndexMap } = await ensureTrackingColumns(
    spreadsheetId,
    tabName,
    headers
  );

  const data: sheets_v4.Schema$ValueRange[] = [];

  for (const rowUpdate of updates) {
    for (const [headerName, value] of Object.entries(rowUpdate.values)) {
      const colIdx = columnIndexMap.get(headerName.trim().toLowerCase());
      if (colIdx === undefined) continue;
      const colLetter = columnIndexToLetter(colIdx);
      data.push({
        range: `${quoteTabName(tabName)}!${colLetter}${rowUpdate.sheetRowIndex}`,
        values: [[value]],
      });
    }
  }

  if (data.length === 0) return;

  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: {
      valueInputOption: "USER_ENTERED",
      data,
    },
  });
}
