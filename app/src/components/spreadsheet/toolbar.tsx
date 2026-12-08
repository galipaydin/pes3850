"use client";

import React from "react";
import {
  Upload,
  Save,
  Download,
  Plus,
  Trash2,
  ArrowUpDown,
  Search,
  FileSpreadsheet,
  FileText,
  FileCode,
  FolderOpen,
  Sparkles,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import { SpreadsheetFile } from "@/lib/types";

interface ToolbarProps {
  currentFile: SpreadsheetFile | null;
  files: SpreadsheetFile[];
  onSelectFile: (fileId: string) => void;
  onOpenUpload: () => void;
  onOpenFileManage: () => void;
  isDirty: boolean;
  isSaving: boolean;
  onSave: () => void;
  onInsertRow: () => void;
  onDeleteRow: () => void;
  onInsertColumn: () => void;
  onDeleteColumn: () => void;
  onSortColumn: (direction: "asc" | "desc") => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSeedDemo: () => void;
}

export function Toolbar({
  currentFile,
  files,
  onSelectFile,
  onOpenUpload,
  onOpenFileManage,
  isDirty,
  isSaving,
  onSave,
  onInsertRow,
  onDeleteRow,
  onInsertColumn,
  onDeleteColumn,
  onSortColumn,
  onExportExcel,
  onExportCsv,
  onExportJson,
  searchQuery,
  onSearchChange,
  onSeedDemo,
}: ToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between border-b border-border bg-card/60 backdrop-blur-xs px-3 py-1.5 gap-2 select-none text-xs">
      {/* Left section: File switcher, Upload, Save, Files library */}
      <div className="flex items-center space-x-1.5 flex-wrap">
        {/* File Switcher Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs font-medium max-w-[220px] justify-between border-border"
              />
            }
          >
            <div className="flex items-center space-x-1.5 truncate">
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">
                {currentFile ? currentFile.name : "Select Workbook"}
              </span>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs">
                SQLite Workbooks ({files.length})
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {files.length === 0 ? (
              <div className="p-2 text-xs text-muted-foreground text-center">
                No files uploaded yet.
              </div>
            ) : (
              files.map((file) => (
                <DropdownMenuItem
                  key={file.id}
                  onClick={() => onSelectFile(file.id)}
                  className={`text-xs flex items-center justify-between cursor-pointer ${
                    file.id === currentFile?.id ? "bg-muted font-medium" : ""
                  }`}
                >
                  <span className="truncate mr-2">{file.name}</span>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {file.sheet_count} sheet{file.sheet_count > 1 ? "s" : ""}
                  </span>
                </DropdownMenuItem>
              ))
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onOpenFileManage}
              className="text-xs cursor-pointer text-muted-foreground"
            >
              <FolderOpen className="w-3.5 h-3.5 mr-2" />
              Manage All Files...
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Upload Button */}
        <Button
          variant="default"
          size="sm"
          onClick={onOpenUpload}
          className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
        >
          <Upload className="w-3.5 h-3.5 mr-1" />
          Upload File
        </Button>

        {/* Save to SQLite Button */}
        <Button
          variant={isDirty ? "default" : "outline"}
          size="sm"
          onClick={onSave}
          disabled={!isDirty || isSaving}
          className={`h-7 text-xs ${
            isDirty
              ? "bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-xs"
              : "text-muted-foreground"
          }`}
          title={isDirty ? "Save unsaved changes to SQLite" : "All changes saved to SQLite"}
        >
          <Save className="w-3.5 h-3.5 mr-1" />
          {isSaving ? "Saving..." : isDirty ? "Save to SQLite" : "Saved"}
        </Button>

        {/* Save state badge indicator */}
        <div className="flex items-center px-1 text-[11px] text-muted-foreground">
          {isDirty ? (
            <span className="flex items-center text-amber-600 dark:text-amber-400">
              <Clock className="w-3 h-3 mr-1" /> Unsaved
            </span>
          ) : (
            <span className="flex items-center text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-3 h-3 mr-1" /> SQLite Synced
            </span>
          )}
        </div>

        <div className="h-4 w-[1px] bg-border mx-1" />

        {/* Demo Data button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={onSeedDemo}
          className="h-7 text-xs text-muted-foreground hover:text-foreground"
          title="Seed realistic sample Excel & CSV datasets"
        >
          <Sparkles className="w-3.5 h-3.5 mr-1 text-amber-500" />
          Sample Data
        </Button>
      </div>

      {/* Middle & Right section: Row/Col tools, Sorting, Search, Export */}
      <div className="flex items-center space-x-1.5 flex-wrap">
        {/* Row Operations */}
        <Button
          variant="ghost"
          size="sm"
          onClick={onInsertRow}
          className="h-7 px-2 text-xs"
          title="Insert a new row below current selection"
        >
          <Plus className="w-3.5 h-3.5 mr-1" />
          Row
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={onDeleteRow}
          className="h-7 px-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
          title="Delete selected row"
        >
          <Trash2 className="w-3.5 h-3.5 mr-1" />
          Row
        </Button>

        {/* Col Operations */}
        <Button
          variant="ghost"
          size="sm"
          onClick={onInsertColumn}
          className="h-7 px-2 text-xs"
          title="Insert a new column to the right"
        >
          <Plus className="w-3.5 h-3.5 mr-1" />
          Col
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={onDeleteColumn}
          className="h-7 px-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
          title="Delete selected column"
        >
          <Trash2 className="w-3.5 h-3.5 mr-1" />
          Col
        </Button>

        <div className="h-4 w-[1px] bg-border mx-0.5" />

        {/* Column Sorting */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="sm" className="h-7 px-2 text-xs" />}
          >
            <ArrowUpDown className="w-3.5 h-3.5 mr-1" />
            Sort
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 text-xs">
            <DropdownMenuItem onClick={() => onSortColumn("asc")}>
              Sort Ascending (A → Z)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onSortColumn("desc")}>
              Sort Descending (Z → A)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="h-4 w-[1px] bg-border mx-0.5" />

        {/* Search / Filter Input */}
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 absolute left-2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search cells..."
            className="h-7 pl-7 pr-2 w-32 md:w-44 text-xs bg-muted/40 border border-border rounded focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:bg-background transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2 text-muted-foreground hover:text-foreground text-xs"
            >
              ×
            </button>
          )}
        </div>

        {/* Export Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" size="sm" className="h-7 text-xs border-border" />}
          >
            <Download className="w-3.5 h-3.5 mr-1" />
            Export
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 text-xs">
            <DropdownMenuItem onClick={onExportExcel} className="cursor-pointer">
              <FileSpreadsheet className="w-3.5 h-3.5 mr-2 text-emerald-600" />
              Export Excel (.xlsx)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onExportCsv} className="cursor-pointer">
              <FileText className="w-3.5 h-3.5 mr-2 text-blue-600" />
              Export CSV (.csv)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onExportJson} className="cursor-pointer">
              <FileCode className="w-3.5 h-3.5 mr-2 text-amber-600" />
              Export JSON (.json)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

