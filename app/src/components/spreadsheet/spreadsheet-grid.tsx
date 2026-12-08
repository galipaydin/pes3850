"use client";

import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
  MouseEvent,
  KeyboardEvent,
} from "react";
import { CellValue, CellCoordinate, CellSelection } from "@/lib/types";
import { columnIndexToLetter, isNumeric } from "@/lib/excel-utils";
import { cn } from "@/lib/utils";

interface SpreadsheetGridProps {
  headers: string[];
  data: CellValue[][];
  activeCell: CellCoordinate;
  onActiveCellChange: (cell: CellCoordinate) => void;
  selection: CellSelection;
  onSelectionChange: (selection: CellSelection) => void;
  onCellEdit: (row: number, col: number, newValue: CellValue) => void;
  searchQuery: string;
  isEditing: boolean;
  setIsEditing: (editing: boolean) => void;
  pageOffset?: number; // for pagination row number display
}

export function SpreadsheetGrid({
  headers,
  data,
  activeCell,
  onActiveCellChange,
  selection,
  onSelectionChange,
  onCellEdit,
  searchQuery,
  isEditing,
  setIsEditing,
  pageOffset = 0,
}: SpreadsheetGridProps) {
  const [editingValue, setEditingValue] = useState<string>("");
  // User-resized widths; the grid is re-mounted (via `key`) when the sheet changes
  const [widthOverrides, setWidthOverrides] = useState<Record<number, number>>({});
  const resizeStartX = useRef<number>(0);
  const resizeStartWidth = useRef<number>(0);
  const isMouseDownRef = useRef<boolean>(false);
  const isEditingRef = useRef<boolean>(false);
  const gridContainerRef = useRef<HTMLDivElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  // Default column widths based on content
  const defaultWidths = useMemo(
    () =>
      headers.map((h, colIdx) => {
        let maxLen = Math.max(String(h || "").length, 4);
        for (let r = 0; r < Math.min(data.length, 50); r++) {
          const val = data[r]?.[colIdx];
          if (val !== undefined && val !== null) {
            maxLen = Math.max(maxLen, String(val).length);
          }
        }
        return Math.min(Math.max(maxLen * 9 + 30, 110), 320);
      }),
    [headers, data]
  );

  const columnWidths = useMemo(
    () => defaultWidths.map((w, i) => widthOverrides[i] ?? w),
    [defaultWidths, widthOverrides]
  );

  const cellToString = (row: number, col: number) => {
    const v = data[row]?.[col];
    return v !== undefined && v !== null ? String(v) : "";
  };

  // Enter edit mode, optionally replacing the content (when the user starts typing)
  const startEditing = (row: number, col: number, initial?: string) => {
    setEditingValue(initial ?? cellToString(row, col));
    isEditingRef.current = true;
    setIsEditing(true);
  };

  // Focus input when editing begins
  useEffect(() => {
    if (isEditing && editInputRef.current) {
      editInputRef.current.focus();
      const len = editInputRef.current.value.length;
      editInputRef.current.setSelectionRange(len, len);
    }
  }, [isEditing]);

  // Handle Column Resizing
  const handleResizeStart = (e: MouseEvent, colIdx: number) => {
    e.stopPropagation();
    e.preventDefault();
    resizeStartX.current = e.clientX;
    resizeStartWidth.current = columnWidths[colIdx] || 110;

    const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
      const deltaX = moveEvent.clientX - resizeStartX.current;
      const newWidth = Math.max(resizeStartWidth.current + deltaX, 60);
      setWidthOverrides((prev) => ({ ...prev, [colIdx]: newWidth }));
    };

    const handleMouseUp = () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  // Check if cell is inside selection box
  const isCellSelected = useCallback(
    (row: number, col: number) => {
      const minRow = Math.min(selection.startRow, selection.endRow);
      const maxRow = Math.max(selection.startRow, selection.endRow);
      const minCol = Math.min(selection.startCol, selection.endCol);
      const maxCol = Math.max(selection.startCol, selection.endCol);

      return row >= minRow && row <= maxRow && col >= minCol && col <= maxCol;
    },
    [selection]
  );

  const isCellActive = useCallback(
    (row: number, col: number) => {
      return activeCell.row === row && activeCell.col === col;
    },
    [activeCell]
  );

  // Mouse handlers for cell selection
  const handleCellMouseDown = (row: number, col: number, e: MouseEvent) => {
    if (e.button !== 0) return; // Only left click

    if (isEditing) {
      commitEdit();
    }

    isMouseDownRef.current = true;

    if (e.shiftKey) {
      onSelectionChange({
        startRow: activeCell.row,
        startCol: activeCell.col,
        endRow: row,
        endCol: col,
      });
    } else {
      onActiveCellChange({ row, col });
      onSelectionChange({
        startRow: row,
        startCol: col,
        endRow: row,
        endCol: col,
      });
    }
  };

  const handleCellMouseEnter = (row: number, col: number) => {
    if (isMouseDownRef.current) {
      onSelectionChange({
        ...selection,
        endRow: row,
        endCol: col,
      });
    }
  };

  useEffect(() => {
    const handleGlobalMouseUp = () => {
      isMouseDownRef.current = false;
    };
    window.addEventListener("mouseup", handleGlobalMouseUp);
    return () => window.removeEventListener("mouseup", handleGlobalMouseUp);
  }, []);

  // Keyboard navigation
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isEditing) return;

    const maxRow = data.length - 1;
    const maxCol = headers.length - 1;

    let nextRow = activeCell.row;
    let nextCol = activeCell.col;

    switch (e.key) {
      case "ArrowUp":
        e.preventDefault();
        nextRow = Math.max(activeCell.row - 1, 0);
        break;
      case "ArrowDown":
        e.preventDefault();
        nextRow = Math.min(activeCell.row + 1, maxRow);
        break;
      case "ArrowLeft":
        e.preventDefault();
        nextCol = Math.max(activeCell.col - 1, 0);
        break;
      case "ArrowRight":
        e.preventDefault();
        nextCol = Math.min(activeCell.col + 1, maxCol);
        break;
      case "Tab":
        e.preventDefault();
        if (e.shiftKey) {
          nextCol = Math.max(activeCell.col - 1, 0);
        } else {
          nextCol = Math.min(activeCell.col + 1, maxCol);
        }
        break;
      case "Enter":
      case "F2":
        e.preventDefault();
        startEditing(activeCell.row, activeCell.col);
        return;
      case "Delete":
      case "Backspace":
        e.preventDefault();
        clearSelection();
        return;
      default:
        // If user starts typing directly into the active cell, replace its content
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          startEditing(activeCell.row, activeCell.col, e.key);
        }
        return;
    }

    if (e.shiftKey && e.key.startsWith("Arrow")) {
      onSelectionChange({
        ...selection,
        endRow: nextRow,
        endCol: nextCol,
      });
    } else {
      onActiveCellChange({ row: nextRow, col: nextCol });
      onSelectionChange({
        startRow: nextRow,
        startCol: nextCol,
        endRow: nextRow,
        endCol: nextCol,
      });
    }
  };

  // Commit is guarded by a ref so the input's onBlur (fired when it unmounts
  // or loses focus) cannot commit a second time into a different cell.
  const commitEdit = () => {
    if (!isEditingRef.current) return;
    isEditingRef.current = false;
    let parsedVal: CellValue = editingValue;
    if (editingValue.trim() !== "" && !isNaN(Number(editingValue))) {
      parsedVal = Number(editingValue);
    }
    onCellEdit(activeCell.row, activeCell.col, parsedVal);
    setIsEditing(false);
  };

  const cancelEdit = () => {
    isEditingRef.current = false;
    setIsEditing(false);
  };

  const moveTo = (row: number, col: number) => {
    onActiveCellChange({ row, col });
    onSelectionChange({ startRow: row, startCol: col, endRow: row, endCol: col });
  };

  const handleEditInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitEdit();
      moveTo(Math.min(activeCell.row + 1, data.length - 1), activeCell.col);
      gridContainerRef.current?.focus();
    } else if (e.key === "Tab") {
      e.preventDefault();
      commitEdit();
      moveTo(activeCell.row, Math.min(activeCell.col + 1, headers.length - 1));
      gridContainerRef.current?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelEdit();
      gridContainerRef.current?.focus();
    }
  };

  const clearSelection = () => {
    const minRow = Math.min(selection.startRow, selection.endRow);
    const maxRow = Math.max(selection.startRow, selection.endRow);
    const minCol = Math.min(selection.startCol, selection.endCol);
    const maxCol = Math.max(selection.startCol, selection.endCol);

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        onCellEdit(r, c, "");
      }
    }
  };

  // Header select row/col
  const selectColumn = (colIdx: number) => {
    onActiveCellChange({ row: 0, col: colIdx });
    onSelectionChange({
      startRow: 0,
      startCol: colIdx,
      endRow: data.length - 1,
      endCol: colIdx,
    });
  };

  const selectRow = (rowIdx: number) => {
    onActiveCellChange({ row: rowIdx, col: 0 });
    onSelectionChange({
      startRow: rowIdx,
      startCol: 0,
      endRow: rowIdx,
      endCol: headers.length - 1,
    });
  };

  const selectAll = () => {
    onActiveCellChange({ row: 0, col: 0 });
    onSelectionChange({
      startRow: 0,
      startCol: 0,
      endRow: data.length - 1,
      endCol: headers.length - 1,
    });
  };

  const hasSearch = searchQuery.trim().length > 0;
  const searchLower = searchQuery.toLowerCase().trim();

  return (
    <div
      ref={gridContainerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="flex-1 w-full h-full overflow-auto bg-background focus:outline-none select-none relative font-sans text-xs"
    >
      <table className="border-collapse table-fixed w-max text-left">
        {/* Column Width Definitions */}
        <colgroup>
          <col style={{ width: 48 }} /> {/* Row index column */}
          {headers.map((_, idx) => (
            <col key={idx} style={{ width: columnWidths[idx] || 110 }} />
          ))}
        </colgroup>

        {/* Top Header Row (Excel Letters & Custom Column Names) */}
        <thead className="sticky top-0 z-20 bg-muted/95 backdrop-blur-xs select-none shadow-xs">
          {/* Row 1: Excel Letters (A, B, C...) */}
          <tr className="h-7 border-b border-border text-[11px] font-semibold text-muted-foreground">
            {/* Top-Left All-Select Corner */}
            <th
              onClick={selectAll}
              className="sticky left-0 z-30 bg-muted/95 border-r border-b border-border w-12 text-center cursor-pointer hover:bg-muted font-mono"
              title="Select All Cells (Ctrl+A)"
            >
              <div className="w-2.5 h-2.5 border-r-2 border-b-2 border-muted-foreground/40 m-auto rotate-45" />
            </th>

            {headers.map((header, colIdx) => {
              const letter = columnIndexToLetter(colIdx);
              const isColActive = activeCell.col === colIdx;
              const isColSelected =
                colIdx >= Math.min(selection.startCol, selection.endCol) &&
                colIdx <= Math.max(selection.startCol, selection.endCol);

              return (
                <th
                  key={colIdx}
                  onClick={() => selectColumn(colIdx)}
                  style={{ width: columnWidths[colIdx] || 110 }}
                  className={cn(
                    "relative px-2 py-1 text-center font-mono border-r border-border truncate cursor-pointer transition-colors group",
                    isColActive || isColSelected
                      ? "bg-emerald-100/70 text-emerald-900 font-bold dark:bg-emerald-950/60 dark:text-emerald-200"
                      : "hover:bg-muted/80 text-foreground"
                  )}
                >
                  <div className="flex flex-col items-center justify-center leading-tight">
                    <span className="text-[11px] font-bold tracking-wider">{letter}</span>
                    <span className="text-[10px] font-normal text-muted-foreground truncate w-full px-1">
                      {header}
                    </span>
                  </div>

                  {/* Resizer Handle */}
                  <div
                    onMouseDown={(e) => handleResizeStart(e, colIdx)}
                    className="absolute top-0 right-0 w-2 h-full cursor-col-resize hover:bg-emerald-500/50 z-20"
                    title="Drag to resize column"
                  />
                </th>
              );
            })}
          </tr>
        </thead>

        {/* Data Rows */}
        <tbody className="divide-y divide-border">
          {data.map((row, rowIdx) => {
            const isRowActive = activeCell.row === rowIdx;
            const isRowSelected =
              rowIdx >= Math.min(selection.startRow, selection.endRow) &&
              rowIdx <= Math.max(selection.startRow, selection.endRow);
            const displayRowNumber = pageOffset + rowIdx + 1;

            return (
              <tr key={rowIdx} className="h-7 hover:bg-muted/30">
                {/* Row Header (1, 2, 3...) */}
                <td
                  onClick={() => selectRow(rowIdx)}
                  className={cn(
                    "sticky left-0 z-10 bg-muted/95 border-r border-border text-center font-mono text-[11px] text-muted-foreground select-none cursor-pointer transition-colors w-12",
                    isRowActive || isRowSelected
                      ? "bg-emerald-100/70 text-emerald-900 font-bold dark:bg-emerald-950/60 dark:text-emerald-200"
                      : "hover:bg-muted"
                  )}
                >
                  {displayRowNumber}
                </td>

                {/* Cells in Row */}
                {headers.map((_, colIdx) => {
                  const val = row[colIdx];
                  const cellSelected = isCellSelected(rowIdx, colIdx);
                  const cellActive = isCellActive(rowIdx, colIdx);
                  const isNum = isNumeric(val);

                  // Search match
                  const isMatch =
                    hasSearch &&
                    val !== undefined &&
                    val !== null &&
                    String(val).toLowerCase().includes(searchLower);

                  return (
                    <td
                      key={colIdx}
                      onMouseDown={(e) => handleCellMouseDown(rowIdx, colIdx, e)}
                      onMouseEnter={() => handleCellMouseEnter(rowIdx, colIdx)}
                      onDoubleClick={() => {
                        moveTo(rowIdx, colIdx);
                        startEditing(rowIdx, colIdx);
                      }}
                      style={{ width: columnWidths[colIdx] || 110 }}
                      className={cn(
                        "relative px-2 py-0.5 border-r border-border text-xs truncate transition-all cursor-cell",
                        isNum ? "text-right font-mono" : "text-left",
                        // Selection background
                        cellSelected && !cellActive && "bg-emerald-500/15",
                        // Search highlight
                        isMatch && "bg-amber-100 dark:bg-amber-900/40 text-amber-950 dark:text-amber-100 font-medium"
                      )}
                    >
                      {cellActive && isEditing ? (
                        <input
                          ref={editInputRef}
                          type="text"
                          value={editingValue}
                          onChange={(e) => setEditingValue(e.target.value)}
                          onKeyDown={handleEditInputKeyDown}
                          onBlur={commitEdit}
                          className="absolute inset-0 w-full h-full px-2 text-xs bg-background border-2 border-emerald-600 outline-none z-30 font-sans"
                        />
                      ) : (
                        <span className="block truncate">
                          {val !== undefined && val !== null ? String(val) : ""}
                        </span>
                      )}

                      {/* Active Cell Excel Selection Border */}
                      {cellActive && !isEditing && (
                        <div className="absolute inset-0 pointer-events-none border-2 border-emerald-600 z-10">
                          {/* Excel Fill Handle (bottom right dot) */}
                          <div className="absolute -bottom-1 -right-1 w-2 h-2 bg-emerald-700 border border-white" />
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

