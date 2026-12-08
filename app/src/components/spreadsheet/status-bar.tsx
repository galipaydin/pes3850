"use client";

import React from "react";
import { SpreadsheetStatistics } from "@/lib/types";
import { getCellAddress } from "@/lib/excel-utils";

interface StatusBarProps {
  isEditing: boolean;
  activeRow: number;
  activeCol: number;
  totalRows: number;
  totalCols: number;
  statistics: SpreadsheetStatistics | null;
  pageSize: number;
  onPageSizeChange: (newSize: number) => void;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function StatusBar({
  isEditing,
  activeRow,
  activeCol,
  totalRows,
  totalCols,
  statistics,
  pageSize,
  onPageSizeChange,
  currentPage,
  totalPages,
  onPageChange,
}: StatusBarProps) {
  const currentAddress = getCellAddress(activeRow, activeCol);

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat(undefined, {
      maximumFractionDigits: 2,
    }).format(num);
  };

  return (
    <div className="flex items-center justify-between h-7 bg-muted/90 border-t border-border px-3 text-[11px] select-none text-muted-foreground font-mono">
      {/* Left side: Ready status and cell info */}
      <div className="flex items-center space-x-3">
        <div className="flex items-center space-x-1.5">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isEditing ? "bg-amber-500 animate-pulse" : "bg-emerald-500"
            }`}
          />
          <span className="font-sans font-medium uppercase text-[10px] tracking-wider text-foreground">
            {isEditing ? "Edit" : "Ready"}
          </span>
        </div>

        <span className="text-border">|</span>

        <span>
          Cell: <strong className="text-foreground">{currentAddress}</strong>
        </span>

        <span className="text-border">|</span>

        <span>
          {totalRows} Rows × {totalCols} Cols
        </span>
      </div>

      {/* Center: Selected Cell Statistics (Excel-style) */}
      <div className="flex items-center space-x-3">
        {statistics && statistics.count > 0 && (
          <>
            {statistics.numericCount > 0 && (
              <>
                <span>
                  Average:{" "}
                  <strong className="text-foreground">
                    {formatNumber(statistics.avg)}
                  </strong>
                </span>
                <span className="text-border">|</span>
              </>
            )}

            <span>
              Count:{" "}
              <strong className="text-foreground">{statistics.count}</strong>
            </span>

            {statistics.numericCount > 0 && (
              <>
                <span className="text-border">|</span>
                <span>
                  Min:{" "}
                  <strong className="text-foreground">
                    {formatNumber(statistics.min!)}
                  </strong>
                </span>
                <span className="text-border">|</span>
                <span>
                  Max:{" "}
                  <strong className="text-foreground">
                    {formatNumber(statistics.max!)}
                  </strong>
                </span>
                <span className="text-border">|</span>
                <span>
                  Sum:{" "}
                  <strong className="text-foreground">
                    {formatNumber(statistics.sum)}
                  </strong>
                </span>
              </>
            )}
          </>
        )}
      </div>

      {/* Right side: Pagination & Rows per page */}
      <div className="flex items-center space-x-2 font-sans">
        {totalPages > 1 && (
          <div className="flex items-center space-x-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
              className="px-1.5 py-0.5 rounded border border-border disabled:opacity-40 hover:bg-background text-foreground transition-colors"
            >
              Prev
            </button>
            <span className="px-1">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange(currentPage + 1)}
              className="px-1.5 py-0.5 rounded border border-border disabled:opacity-40 hover:bg-background text-foreground transition-colors"
            >
              Next
            </button>
          </div>
        )}

        <div className="flex items-center space-x-1">
          <span className="text-[10px]">Show:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-5 text-[11px] bg-background border border-border rounded px-1 text-foreground focus:outline-none"
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value={250}>250</option>
            <option value={1000}>1000</option>
          </select>
        </div>
      </div>
    </div>
  );
}

