"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Save,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Check,
  Loader2,
  CheckCircle2,
  Clock,
  ArrowUpDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface CellUpdate {
  row_index: number;
  column: string;
  new_value: any;
}

interface FastApiSpreadsheetProps {
  fileId: string;
  filename: string;
  onBack: () => void;
  onFileSaved?: () => void;
}

export function FastApiSpreadsheetView({
  fileId,
  filename,
  onBack,
  onFileSaved,
}: FastApiSpreadsheetProps) {
  // Slicing state
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [totalRows, setTotalRows] = useState<number>(0);
  const [offset, setOffset] = useState<number>(0);
  const limit = 50;

  // Sorting
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // Loading & error
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Staged mutations
  const [cellUpdates, setCellUpdates] = useState<CellUpdate[]>([]);
  const [droppedRowIndices, setDroppedRowIndices] = useState<number[]>([]);
  const [renamedColumns, setRenamedColumns] = useState<Record<string, string>>({});

  // Active inline cell editor
  const [editingCell, setEditingCell] = useState<{ rowIdx: number; col: string } | null>(null);
  const [editValue, setEditValue] = useState<string>("");

  // Active column rename editor
  const [editingHeader, setEditingHeader] = useState<string | null>(null);
  const [headerNewName, setHeaderNewName] = useState<string>("");

  // Fetch windowed slice from Next.js -> FastAPI
  const loadSlice = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/files/${fileId}/slice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offset,
          limit,
          sort_column: sortColumn,
          sort_direction: sortDirection,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load rows.");

      setColumns(data.columns || []);
      setRows(data.rows || []);
      setTotalRows(data.total_rows || 0);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Load error");
    } finally {
      setIsLoading(false);
    }
  }, [fileId, offset, limit, sortColumn, sortDirection]);

  useEffect(() => {
    loadSlice();
  }, [loadSlice]);

  // Stage a cell edit
  const handleCommitCellEdit = () => {
    if (!editingCell) return;
    const { rowIdx, col } = editingCell;

    let parsed: any = editValue;
    if (editValue.trim() !== "" && !isNaN(Number(editValue))) {
      parsed = Number(editValue);
    }

    // Update local state
    setRows((prev) => {
      const copy = [...prev];
      if (copy[rowIdx]) {
        copy[rowIdx] = { ...copy[rowIdx], [col]: parsed };
      }
      return copy;
    });

    // Record staged update (actual 0-based index)
    const actualDataIndex = offset + rowIdx;
    setCellUpdates((prev) => [
      ...prev.filter((u) => !(u.row_index === actualDataIndex && u.column === col)),
      { row_index: actualDataIndex, column: col, new_value: parsed },
    ]);

    setEditingCell(null);
  };

  // Stage dropping a row
  const handleDropRow = (localRowIdx: number) => {
    const actualDataIndex = offset + localRowIdx;
    setDroppedRowIndices((prev) => Array.from(new Set([...prev, actualDataIndex])));
    setRows((prev) => prev.filter((_, idx) => idx !== localRowIdx));
  };

  // Stage renaming column
  const handleCommitRenameHeader = () => {
    if (!editingHeader || !headerNewName.trim() || headerNewName === editingHeader) {
      setEditingHeader(null);
      return;
    }

    const trimmed = headerNewName.trim();
    setColumns((prev) => prev.map((c) => (c === editingHeader ? trimmed : c)));
    setRenamedColumns((prev) => ({ ...prev, [editingHeader]: trimmed }));
    setEditingHeader(null);
  };

  // Commit all changes to disk via FastAPI
  const handleSaveChanges = async () => {
    setIsSaving(true);
    try {
      const res = await fetch(`/api/files/${fileId}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rename_columns: Object.keys(renamedColumns).length > 0 ? renamedColumns : undefined,
          drop_row_indices: droppedRowIndices.length > 0 ? droppedRowIndices : undefined,
          cell_updates: cellUpdates.length > 0 ? cellUpdates : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save changes.");

      setCellUpdates([]);
      setDroppedRowIndices([]);
      setRenamedColumns({});
      await loadSlice();
      if (onFileSaved) onFileSaved();
    } catch (err) {
      alert("Error: " + String(err));
    } finally {
      setIsSaving(false);
    }
  };

  const pendingCount =
    cellUpdates.length + droppedRowIndices.length + Object.keys(renamedColumns).length;

  const totalPages = Math.ceil(totalRows / limit) || 1;
  const currentPage = Math.floor(offset / limit) + 1;

  const handleSort = (col: string) => {
    if (sortColumn === col) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(col);
      setSortDirection("asc");
    }
    setOffset(0);
  };

  return (
    <div className="flex flex-col h-screen w-full bg-background text-foreground select-none">
      {/* Top Bar */}
      <div className="h-12 border-b border-border bg-card/60 backdrop-blur-xs px-4 flex items-center justify-between text-xs">
        <div className="flex items-center space-x-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1" />
            Back to Files
          </Button>

          <div className="h-4 w-[1px] bg-border" />

          <div>
            <span className="font-semibold text-foreground text-xs">{filename}</span>
            <span className="text-[11px] text-muted-foreground ml-2">
              (Rows {offset + 1} - {Math.min(offset + limit, totalRows)} of {totalRows})
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {pendingCount > 0 ? (
            <span className="flex items-center text-amber-600 dark:text-amber-400 text-xs font-semibold">
              <Clock className="w-3.5 h-3.5 mr-1" />
              {pendingCount} Pending {pendingCount === 1 ? "Change" : "Changes"}
            </span>
          ) : (
            <span className="flex items-center text-emerald-600 dark:text-emerald-400 text-xs">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
              All changes saved
            </span>
          )}

          <Button
            onClick={handleSaveChanges}
            disabled={pendingCount === 0 || isSaving}
            size="sm"
            className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-xs"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 mr-1.5" />
                Save Changes to Disk
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Main Grid View */}
      <div className="flex-1 overflow-auto relative">
        {isLoading ? (
          <div className="h-full flex flex-col items-center justify-center space-y-2 text-muted-foreground">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
            <p className="text-xs font-mono">Loading rows from FastAPI engine...</p>
          </div>
        ) : error ? (
          <div className="h-full flex items-center justify-center text-xs text-red-600">
            {error}
          </div>
        ) : (
          <table className="w-max border-collapse table-fixed text-left text-xs">
            <thead className="sticky top-0 z-20 bg-muted/95 backdrop-blur-xs shadow-xs border-b border-border">
              <tr>
                <th className="w-12 px-2 py-1.5 text-center font-mono text-[11px] text-muted-foreground border-r border-border">
                  #
                </th>
                {columns.map((col) => {
                  const isRenaming = editingHeader === col;
                  const isSorted = sortColumn === col;

                  return (
                    <th
                      key={col}
                      className="min-w-[120px] max-w-[220px] px-2.5 py-1.5 text-left font-mono border-r border-border truncate relative group"
                    >
                      {isRenaming ? (
                        <div className="flex items-center space-x-1">
                          <input
                            type="text"
                            value={headerNewName}
                            onChange={(e) => setHeaderNewName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleCommitRenameHeader();
                              if (e.key === "Escape") setEditingHeader(null);
                            }}
                            autoFocus
                            className="w-full h-6 px-1.5 text-xs bg-background border border-emerald-600 rounded outline-none"
                          />
                          <button onClick={handleCommitRenameHeader} className="text-emerald-600">
                            <Check className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div
                          className="flex items-center justify-between cursor-pointer"
                          onDoubleClick={() => {
                            setEditingHeader(col);
                            setHeaderNewName(col);
                          }}
                        >
                          <span
                            onClick={() => handleSort(col)}
                            className="font-bold text-foreground truncate hover:text-emerald-600"
                            title="Click to sort, double-click to rename"
                          >
                            {col}
                          </span>
                          <span onClick={() => handleSort(col)} className="text-muted-foreground ml-1">
                            {isSorted ? (
                              sortDirection === "asc" ? "▲" : "▼"
                            ) : (
                              <ArrowUpDown className="w-2.5 h-2.5 opacity-40 group-hover:opacity-100" />
                            )}
                          </span>
                        </div>
                      )}
                    </th>
                  );
                })}
                <th className="w-16 px-2 py-1.5 text-center font-mono text-[11px] text-muted-foreground">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-mono">
              {rows.map((row, rowIdx) => {
                const displayRowIdx = offset + rowIdx + 1;

                return (
                  <tr key={rowIdx} className="h-7 hover:bg-muted/40 transition-colors">
                    <td className="px-2 py-1 text-center text-muted-foreground border-r border-border text-[11px]">
                      {displayRowIdx}
                    </td>

                    {columns.map((col) => {
                      const isEditing =
                        editingCell?.rowIdx === rowIdx && editingCell?.col === col;
                      const val = row[col];

                      return (
                        <td
                          key={col}
                          onDoubleClick={() => {
                            setEditingCell({ rowIdx, col });
                            setEditValue(val !== undefined && val !== null ? String(val) : "");
                          }}
                          className="px-2.5 py-1 border-r border-border truncate cursor-cell relative"
                        >
                          {isEditing ? (
                            <input
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleCommitCellEdit();
                                if (e.key === "Escape") setEditingCell(null);
                              }}
                              onBlur={handleCommitCellEdit}
                              autoFocus
                              className="absolute inset-0 w-full h-full px-2 text-xs bg-background border-2 border-emerald-600 outline-none font-sans"
                            />
                          ) : (
                            <span className="truncate block">
                              {val !== undefined && val !== null ? String(val) : ""}
                            </span>
                          )}
                        </td>
                      );
                    })}

                    <td className="px-1 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => handleDropRow(rowIdx)}
                        className="p-1 text-muted-foreground hover:text-red-600 rounded transition-colors"
                        title="Delete row (Drop Row)"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Bottom Bar & Pagination */}
      <div className="h-8 border-t border-border bg-muted/70 px-4 flex items-center justify-between text-xs font-mono text-muted-foreground">
        <div>
          Total <strong>{totalRows}</strong> rows • Page {currentPage} of {totalPages}
        </div>

        <div className="flex items-center space-x-2 font-sans">
          <Button
            variant="outline"
            size="sm"
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - limit))}
            className="h-6 px-2 text-[11px]"
          >
            <ChevronLeft className="w-3 h-3 mr-1" />
            Previous 50
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={offset + limit >= totalRows}
            onClick={() => setOffset(offset + limit)}
            className="h-6 px-2 text-[11px]"
          >
            Next 50
            <ChevronRight className="w-3 h-3 ml-1" />
          </Button>
        </div>
      </div>
    </div>
  );
}
