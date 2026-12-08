import * as XLSX from "xlsx";
import { CellValue, SpreadsheetSheet } from "./types";

export function exportToExcel(
  filename: string,
  sheets: SpreadsheetSheet[]
) {
  const workbook = XLSX.utils.book_new();

  sheets.forEach((sheet) => {
    // Combine headers and data into 2D array
    const aoa: CellValue[][] = [sheet.headers, ...sheet.data];
    const worksheet = XLSX.utils.aoa_to_sheet(aoa);

    // Auto-fit column widths
    const colWidths = sheet.headers.map((h, colIdx) => {
      let maxLen = String(h || "").length;
      for (let r = 0; r < Math.min(sheet.data.length, 100); r++) {
        const val = sheet.data[r]?.[colIdx];
        if (val !== undefined && val !== null) {
          maxLen = Math.max(maxLen, String(val).length);
        }
      }
      return { wch: Math.min(Math.max(maxLen + 2, 10), 40) };
    });
    worksheet["!cols"] = colWidths;

    const safeSheetName = sheet.sheet_name.replace(/[:\\/?*[\]]/g, "_").slice(0, 31) || "Sheet";
    XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);
  });

  const exportName = filename.replace(/\.[^/.]+$/, "") + ".xlsx";
  XLSX.writeFile(workbook, exportName);
}

export function exportToCsv(filename: string, sheet: SpreadsheetSheet) {
  const aoa: CellValue[][] = [sheet.headers, ...sheet.data];
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const csvContent = XLSX.utils.sheet_to_csv(worksheet);

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${sheet.sheet_name || "sheet"}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToJson(filename: string, sheet: SpreadsheetSheet) {
  const rows = sheet.data.map((row) => {
    const obj: Record<string, CellValue> = {};
    sheet.headers.forEach((header, idx) => {
      obj[header || `col_${idx + 1}`] = row[idx] ?? "";
    });
    return obj;
  });

  const jsonString = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(rows, null, 2));
  const link = document.createElement("a");
  link.setAttribute("href", jsonString);
  link.setAttribute("download", `${sheet.sheet_name || "sheet"}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

