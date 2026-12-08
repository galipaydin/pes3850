"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SpreadsheetFile } from "@/lib/types";
import { formatBytes } from "@/lib/excel-utils";
import {
  FolderOpen,
  FileSpreadsheet,
  FileText,
  Trash2,
  Calendar,
  Layers,
  HardDrive,
  Upload,
} from "lucide-react";

interface FileManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  files: SpreadsheetFile[];
  currentFileId: string | null;
  onSelectFile: (fileId: string) => void;
  onDeleteFile: (fileId: string) => Promise<void>;
  onOpenUpload: () => void;
}

export function FileManagerDialog({
  open,
  onOpenChange,
  files,
  currentFileId,
  onSelectFile,
  onDeleteFile,
  onOpenUpload,
}: FileManagerDialogProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (fileId: string) => {
    setDeletingId(fileId);
    try {
      await onDeleteFile(fileId);
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoString;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-center justify-between pr-4">
            <DialogTitle className="flex items-center space-x-2 text-base font-semibold">
              <FolderOpen className="w-5 h-5 text-emerald-600" />
              <span>Spreadsheet Library (SQLite)</span>
            </DialogTitle>
            <Button
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onOpenUpload();
              }}
              className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <Upload className="w-3.5 h-3.5 mr-1" />
              Upload New
            </Button>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            All files are parsed and stored in your local SQLite database (`spreadsheet.db`).
          </DialogDescription>
        </DialogHeader>

        {/* Files List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 -mr-1">
          {files.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground text-xs">
              <FolderOpen className="w-10 h-10 mx-auto text-muted-foreground/40 mb-2" />
              <p>No spreadsheets in SQLite database yet.</p>
              <p className="text-[11px] mt-1">Upload a CSV or Excel file to get started.</p>
            </div>
          ) : (
            files.map((file) => {
              const isExcel = file.name.match(/\.xlsx?$|\.xls$/i);
              const isCurrent = file.id === currentFileId;

              return (
                <div
                  key={file.id}
                  className={`flex items-center justify-between p-3 rounded-lg border transition-all ${
                    isCurrent
                      ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-500/40"
                      : "bg-card border-border hover:border-muted-foreground/30"
                  }`}
                >
                  <div
                    onClick={() => {
                      onSelectFile(file.id);
                      onOpenChange(false);
                    }}
                    className="flex items-center space-x-3 flex-1 min-w-0 cursor-pointer"
                  >
                    <div
                      className={`p-2 rounded-lg shrink-0 ${
                        isExcel
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-400"
                          : "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-400"
                      }`}
                    >
                      {isExcel ? (
                        <FileSpreadsheet className="w-5 h-5" />
                      ) : (
                        <FileText className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center space-x-2">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {file.name}
                        </p>
                        {isCurrent && (
                          <span className="text-[10px] font-medium bg-emerald-600 text-white px-1.5 py-0.2 rounded">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="flex items-center space-x-3 text-[11px] text-muted-foreground mt-0.5">
                        <span className="flex items-center">
                          <Layers className="w-3 h-3 mr-1" />
                          {file.sheet_count} sheet{file.sheet_count > 1 ? "s" : ""}
                        </span>
                        <span className="flex items-center">
                          <HardDrive className="w-3 h-3 mr-1" />
                          {formatBytes(file.file_size)}
                        </span>
                        <span className="flex items-center">
                          <Calendar className="w-3 h-3 mr-1" />
                          {formatDate(file.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center space-x-1 pl-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(file.id)}
                      disabled={deletingId === file.id}
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      title="Delete from SQLite"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

