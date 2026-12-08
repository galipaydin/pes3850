export type CellValue = string | number | boolean | null;

export interface SpreadsheetFile {
  id: string;
  name: string;
  original_name: string;
  file_size: number;
  mime_type: string;
  sheet_count: number;
  created_at: string;
  updated_at: string;
}

export interface SheetMeta {
  id: string;
  file_id: string;
  sheet_name: string;
  sheet_index: number;
  row_count: number;
  col_count: number;
}

export interface SpreadsheetSheet extends SheetMeta {
  headers: string[];
  data: CellValue[][];
  created_at: string;
  updated_at: string;
}

export interface CellCoordinate {
  row: number; // 0-indexed data row
  col: number; // 0-indexed column
}

export interface CellSelection {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
}

export interface SpreadsheetStatistics {
  count: number;
  numericCount: number;
  sum: number;
  avg: number;
  min: number | null;
  max: number | null;
}

