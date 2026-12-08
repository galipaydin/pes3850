import * as XLSX from "xlsx";
import Papa from "papaparse";
import { CellValue } from "./types";
import { columnIndexToLetter } from "./excel-utils";

export interface ParsedSheet {
  name: string;
  headers: string[];
  data: CellValue[][];
  rowCount: number;
  colCount: number;
}

export interface ParseResult {
  filename: string;
  sheets: ParsedSheet[];
}

export function parseSpreadsheetBuffer(buffer: Buffer, filename: string): ParseResult {
  const isCsv = /\.(csv|txt|tsv)$/i.test(filename);

  if (isCsv) {
    const text = decodeText(buffer);
    // Detect the delimiter (",", ";", tab...) on non-empty lines only, then parse
    // everything with it so blank rows inside the data are preserved.
    const { meta } = Papa.parse<string[]>(text, { preview: 20, skipEmptyLines: "greedy" });
    const parsed = Papa.parse<string[]>(text, { delimiter: meta.delimiter, skipEmptyLines: false });
    const rawRows = (parsed.data || []).map((row) => row.map(coerceCsvValue));
    return {
      filename,
      sheets: [processRawGrid(rawRows, filename.replace(/\.[^/.]+$/, ""))],
    };
  }

  // XLSX / XLS — dates are kept as serial numbers and decoded timezone-free below
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: false, cellNF: true });
  const sheets = workbook.SheetNames.map((sheetName) =>
    processRawGrid(worksheetToGrid(workbook.Sheets[sheetName]), sheetName)
  );

  return { filename, sheets: sheets.length ? sheets : [processRawGrid([], "Sheet1")] };
}

/**
 * Decode CSV bytes. Strips the UTF-8 BOM that Excel adds and falls back to
 * Windows-1254 (Turkish) when the file is not valid UTF-8.
 */
function decodeText(buffer: Buffer): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    text = new TextDecoder("windows-1254").decode(buffer);
  }
  return text.replace(/^\uFEFF/, "");
}

/** Turn plain numeric strings into numbers, but keep IDs like "007" as text. */
function coerceCsvValue(raw: string): CellValue {
  const v = raw.trim();
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(v) && v.length < 16) return Number(v);
  return raw;
}

/** Read a worksheet cell-by-cell, keeping real numbers and Excel's display text otherwise. */
function worksheetToGrid(ws: XLSX.WorkSheet): CellValue[][] {
  const ref = ws["!ref"];
  if (!ref) return [];
  const range = XLSX.utils.decode_range(ref);
  const rows: CellValue[][] = [];

  for (let r = range.s.r; r <= range.e.r; r++) {
    const row: CellValue[] = [];
    for (let c = range.s.c; c <= range.e.c; c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined;
      row.push(cellToValue(cell));
    }
    rows.push(row);
  }

  // Fill merged regions with the value of their top-left cell
  for (const m of ws["!merges"] || []) {
    const v = rows[m.s.r - range.s.r]?.[m.s.c - range.s.c];
    for (let r = m.s.r; r <= m.e.r; r++) {
      for (let c = m.s.c; c <= m.e.c; c++) {
        const rr = r - range.s.r;
        const cc = c - range.s.c;
        if (rows[rr] && (rows[rr][cc] === "" || rows[rr][cc] == null)) rows[rr][cc] = v ?? "";
      }
    }
  }

  return rows;
}

function cellToValue(cell: XLSX.CellObject | undefined): CellValue {
  if (!cell || cell.v === undefined || cell.v === null) return "";
  switch (cell.t) {
    case "n": {
      const fmt = typeof cell.z === "string" ? cell.z : "General";
      if (fmt !== "General" && XLSX.SSF.is_date(fmt)) return excelSerialToIso(cell.v as number, cell.w);
      // Keep plain numbers numeric; use Excel's formatted text for currency, %, etc.
      return fmt === "General" || fmt === "0" ? (cell.v as number) : (cell.w ?? (cell.v as number));
    }
    case "b":
      return cell.v as boolean;
    case "d": {
      const d = cell.v as Date;
      return d instanceof Date && !isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : (cell.w ?? "");
    }
    case "e":
      return cell.w ?? "#ERROR";
    default:
      return cell.w ?? String(cell.v);
  }
}

const isBlank = (v: unknown) => v === null || v === undefined || String(v).trim() === "";

/** Excel date serial -> "YYYY-MM-DD" or "YYYY-MM-DD HH:MM:SS" (no timezone math involved). */
function excelSerialToIso(serial: number, fallback?: string): CellValue {
  const p = XLSX.SSF.parse_date_code(serial);
  if (!p) return fallback ?? serial;
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = `${p.y}-${pad(p.m)}-${pad(p.d)}`;
  // Time-only formats (e.g. "hh:mm") have serial < 1
  if (serial < 1 && serial >= 0) return `${pad(p.H)}:${pad(p.M)}:${pad(Math.floor(p.S))}`;
  return p.H || p.M || p.S ? `${date} ${pad(p.H)}:${pad(p.M)}:${pad(Math.floor(p.S))}` : date;
}

function processRawGrid(rawRows: CellValue[][], sheetName: string): ParsedSheet {
  // Drop trailing empty rows (e.g. final newline in CSV, formatted-but-empty Excel rows)
  const rows = [...rawRows];
  while (rows.length && rows[rows.length - 1].every(isBlank)) rows.pop();

  if (rows.length === 0) {
    return { name: sheetName || "Sheet1", headers: ["A", "B", "C"], data: [["", "", ""]], rowCount: 1, colCount: 3 };
  }

  // Width = last non-empty column across all rows
  let maxCols = 1;
  for (const row of rows) {
    for (let i = row.length - 1; i >= 0; i--) {
      if (!isBlank(row[i])) {
        maxCols = Math.max(maxCols, i + 1);
        break;
      }
    }
  }

  // First row becomes the header row when it contains any text
  const firstRow = rows[0];
  const useFirstRowAsHeader = rows.length > 1 && firstRow.some((c) => typeof c === "string" && c.trim() !== "");

  const headers = Array.from({ length: maxCols }, (_, i) => {
    const v = useFirstRowAsHeader ? firstRow[i] : undefined;
    return !isBlank(v) ? String(v).trim() : columnIndexToLetter(i);
  });

  let data = (useFirstRowAsHeader ? rows.slice(1) : rows).map((row) => normalizeRow(row, maxCols));
  if (data.length === 0) data = [Array(maxCols).fill("")];

  return { name: sheetName || "Sheet1", headers, data, rowCount: data.length, colCount: maxCols };
}

function normalizeRow(row: CellValue[], maxCols: number): CellValue[] {
  const result: CellValue[] = [];
  for (let i = 0; i < maxCols; i++) {
    const val = row?.[i];
    if (val === undefined || val === null) result.push("");
    else if (typeof val === "number" || typeof val === "boolean") result.push(val);
    else result.push(String(val));
  }
  return result;
}
