"use client";

import React, { useState } from "react";
import { getCellAddress, parseCellAddress } from "@/lib/excel-utils";
import { Check, X } from "lucide-react";

interface FormulaBarProps {
  activeRow: number;
  activeCol: number;
  cellValue: string;
  onNavigateToCell: (row: number, col: number) => void;
  onCellValueChange: (newValue: string) => void;
  onCommitValue: () => void;
}

export function FormulaBar({
  activeRow,
  activeCol,
  cellValue,
  onNavigateToCell,
  onCellValueChange,
  onCommitValue,
}: FormulaBarProps) {
  const currentAddress = getCellAddress(activeRow, activeCol);
  const [nameBoxInput, setNameBoxInput] = useState(currentAddress);
  const [isEditingFormula, setIsEditingFormula] = useState(false);
  const [formulaValue, setFormulaValue] = useState(cellValue);

  // Keep local inputs in sync when the active cell / its value changes
  const [prevAddress, setPrevAddress] = useState(currentAddress);
  if (prevAddress !== currentAddress) {
    setPrevAddress(currentAddress);
    setNameBoxInput(currentAddress);
  }

  const [prevCellValue, setPrevCellValue] = useState(cellValue);
  if (prevCellValue !== cellValue) {
    setPrevCellValue(cellValue);
    setFormulaValue(cellValue);
  }

  const handleNameBoxKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      const parsed = parseCellAddress(nameBoxInput);
      if (parsed) {
        onNavigateToCell(parsed.row, parsed.col);
      } else {
        setNameBoxInput(currentAddress);
      }
      e.currentTarget.blur();
    } else if (e.key === "Escape") {
      setNameBoxInput(currentAddress);
      e.currentTarget.blur();
    }
  };

  const handleFormulaKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      onCellValueChange(formulaValue);
      onCommitValue();
      setIsEditingFormula(false);
      e.currentTarget.blur();
    } else if (e.key === "Escape") {
      setFormulaValue(cellValue);
      setIsEditingFormula(false);
      e.currentTarget.blur();
    }
  };

  const handleCommit = () => {
    onCellValueChange(formulaValue);
    onCommitValue();
    setIsEditingFormula(false);
  };

  const handleCancel = () => {
    setFormulaValue(cellValue);
    setIsEditingFormula(false);
  };

  return (
    <div className="flex items-center h-9 border-b border-border bg-background/95 px-2 text-xs select-none">
      {/* Name Box (Cell Address) */}
      <div className="flex items-center">
        <input
          type="text"
          value={nameBoxInput}
          onChange={(e) => setNameBoxInput(e.target.value.toUpperCase())}
          onKeyDown={handleNameBoxKeyDown}
          onBlur={() => setNameBoxInput(currentAddress)}
          className="w-16 h-6 px-1.5 font-mono text-center font-semibold bg-muted/50 border border-border rounded focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:bg-background"
          title="Name Box (Jump to cell, e.g. A1, B4)"
        />
      </div>

      {/* Formula controls */}
      <div className="flex items-center px-1.5 space-x-0.5 text-muted-foreground border-r border-border mx-1">
        {isEditingFormula ? (
          <>
            <button
              type="button"
              onClick={handleCancel}
              className="p-1 text-red-500 hover:bg-red-50 rounded"
              title="Cancel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleCommit}
              className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
              title="Enter"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          <div className="w-7 text-center font-serif italic font-bold text-muted-foreground select-none text-xs">
            fx
          </div>
        )}
      </div>

      {/* Formula / Value Input */}
      <div className="flex-1 flex items-center">
        <input
          type="text"
          value={formulaValue}
          onFocus={() => setIsEditingFormula(true)}
          onChange={(e) => {
            setFormulaValue(e.target.value);
            onCellValueChange(e.target.value);
          }}
          onKeyDown={handleFormulaKeyDown}
          onBlur={() => {
            setIsEditingFormula(false);
            onCommitValue();
          }}
          placeholder="Enter a value or text..."
          className="w-full h-6 px-2 text-xs bg-transparent focus:outline-none focus:bg-background font-mono truncate"
        />
      </div>
    </div>
  );
}

