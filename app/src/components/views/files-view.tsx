"use client";

import React, { useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  Search,
  Upload,
  Sparkles,
  Trash2,
  Table,
  ShieldAlert,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBytes } from "@/lib/excel-utils";

export interface FileItem {
  id: string;
  original_name: string;
  stored_path: string;
  size_bytes: number;
  row_count: number;
  column_count: number;
  uploaded_at: string;
  updated_at: string;
}

interface FilesViewProps {
  files: FileItem[];
  onOpenSpreadsheet: (fileId: string) => void;
  onOpenAnalysis: (fileId: string) => void;
  onDeleteFile: (fileId: string) => Promise<void>;
  onOpenUpload: () => void;
  onSeedDemo: () => void;
}

export function FilesView({
  files,
  onOpenSpreadsheet,
  onOpenAnalysis,
  onDeleteFile,
  onOpenUpload,
  onSeedDemo,
}: FilesViewProps) {
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = files.filter((f) =>
    f.original_name.toLowerCase().includes(search.toLowerCase().trim())
  );

  const handleDelete = async (fileId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this dataset?")) return;
    setDeletingId(fileId);
    try {
      await onDeleteFile(fileId);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex-1 h-screen overflow-y-auto bg-muted/10 p-6 space-y-6">
      {/* Header and Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Data Management
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Upload sports science datasets, inspect in the browser spreadsheet, or run predictive risk modeling.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onSeedDemo}
            className="h-8 text-xs text-muted-foreground hover:text-foreground"
          >
            <Sparkles className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
            Load Sample Datasets
          </Button>

          <Button
            size="sm"
            onClick={onOpenUpload}
            className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
          >
            <Upload className="w-3.5 h-3.5 mr-1.5" />
            Upload Dataset
          </Button>
        </div>
      </div>

      {/* Search & Count */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search datasets..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-8 text-xs bg-background"
          />
        </div>

        <span className="text-xs text-muted-foreground font-mono">
          Total <strong>{files.length}</strong> {files.length === 1 ? "dataset" : "datasets"}
        </span>
      </div>

      {/* Dataset Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted/50 border-b border-border text-muted-foreground font-medium">
            <tr>
              <th className="px-4 py-3">File Name</th>
              <th className="px-4 py-3">Rows</th>
              <th className="px-4 py-3">Columns</th>
              <th className="px-4 py-3">Size</th>
              <th className="px-4 py-3">Uploaded</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-muted-foreground">
                  No datasets found. Upload a new CSV or Excel file to get started.
                </td>
              </tr>
            ) : (
              filtered.map((file) => {
                const isExcel = file.original_name.match(/\.xlsx?$|\.xls$/i);

                return (
                  <tr key={file.id} className="hover:bg-muted/40 transition-colors">
                    {/* File Name */}
                    <td className="px-4 py-3">
                      <div className="flex items-center space-x-3">
                        <div
                          className={`p-1.5 rounded-lg shrink-0 ${
                            isExcel
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                          }`}
                        >
                          {isExcel ? <FileSpreadsheet className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                        </div>
                        <span className="font-semibold text-foreground truncate max-w-xs">
                          {file.original_name}
                        </span>
                      </div>
                    </td>

                    {/* Rows */}
                    <td className="px-4 py-3 font-mono font-medium text-foreground">
                      {new Intl.NumberFormat().format(file.row_count)} rows
                    </td>

                    {/* Columns */}
                    <td className="px-4 py-3 font-mono text-muted-foreground">
                      {file.column_count} cols
                    </td>

                    {/* Size */}
                    <td className="px-4 py-3 font-mono text-muted-foreground">
                      {formatBytes(file.size_bytes)}
                    </td>

                    {/* Date */}
                    <td className="px-4 py-3 text-muted-foreground">
                      <span className="flex items-center">
                        <Calendar className="w-3.5 h-3.5 mr-1 text-muted-foreground/60" />
                        {new Date(file.uploaded_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end space-x-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onOpenSpreadsheet(file.id)}
                          className="h-7 px-2.5 text-xs text-foreground"
                          title="View & Edit in Spreadsheet"
                        >
                          <Table className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                          Spreadsheet
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onOpenAnalysis(file.id)}
                          className="h-7 px-2.5 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-600/30"
                          title="Exploratory & Risk Analytics"
                        >
                          <ShieldAlert className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                          Analyze
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => handleDelete(file.id, e)}
                          disabled={deletingId === file.id}
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          title="Delete Dataset"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
