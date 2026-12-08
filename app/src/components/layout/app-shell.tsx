"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Sidebar, NavView } from "./sidebar";
import { LoginView } from "@/components/auth/login-view";
import { FilesView, FileItem } from "@/components/views/files-view";
import { FastApiSpreadsheetView } from "@/components/spreadsheet/fastapi-spreadsheet-view";
import { AnalysisView } from "@/components/views/analysis-view";
import { SettingsView } from "@/components/views/settings-view";
import { FileUploadDialog } from "@/components/spreadsheet/file-upload-dialog";
import { Loader2, FileSpreadsheet, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AppShell() {
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [user, setUser] = useState<{
    id: string;
    email: string;
    display_name: string;
    font_family?: string;
    theme?: string;
  } | null>(null);

  const [currentView, setCurrentView] = useState<NavView>("data");
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [isGlobalUploadOpen, setIsGlobalUploadOpen] = useState(false);

  const refreshFiles = useCallback(() => {
    fetch("/api/files")
      .then((res) => res.json())
      .then((data) => {
        const loadedFiles: FileItem[] = data.files || [];
        setFiles(loadedFiles);
        // Default to first file if none selected
        setSelectedFileId((prev) => {
          if (prev && loadedFiles.some((f) => f.id === prev)) return prev;
          return loadedFiles.length > 0 ? loadedFiles[0].id : null;
        });
      })
      .catch((err) => console.error("Error refreshing files:", err));
  }, []);

  // 1. Initial auth and files check on mount
  useEffect(() => {
    let cancelled = false;

    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          if (data.user) {
            setUser(data.user);
            // Apply theme
            if (data.user.theme === "dark") {
              document.documentElement.classList.add("dark");
            } else if (data.user.theme === "light") {
              document.documentElement.classList.remove("dark");
            }
          } else {
            setUser(null);
          }
          setIsAuthLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error("Auth me check error:", err);
          setUser(null);
          setIsAuthLoading(false);
        }
      });

    fetch("/api/files")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          const loadedFiles: FileItem[] = data.files || [];
          setFiles(loadedFiles);
          if (loadedFiles.length > 0) {
            setSelectedFileId(loadedFiles[0].id);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) console.error("Initial files fetch error:", err);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoginSuccess = (loggedInUser: {
    id: string;
    email: string;
    display_name: string;
    font_family?: string;
    theme?: string;
  }) => {
    setUser(loggedInUser);
    refreshFiles();
    setCurrentView("data");
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      setUser(null);
    }
  };

  const handleOpenSpreadsheet = (fileId: string) => {
    setSelectedFileId(fileId);
    setCurrentView("spreadsheet");
  };

  const handleOpenAnalysis = (fileId: string) => {
    setSelectedFileId(fileId);
    setCurrentView("analysis");
  };

  const handleDeleteFile = async (fileId: string) => {
    if (!window.confirm("Are you sure you want to delete this dataset and its records?")) return;
    try {
      const res = await fetch(`/api/files/${fileId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete dataset");
      refreshFiles();
      if (selectedFileId === fileId) {
        setSelectedFileId(null);
      }
    } catch (err) {
      alert("Error: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const handleSeedDemo = async () => {
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      const data = await res.json();
      if (data.files && data.files.length > 0) {
        setFiles(data.files);
        setSelectedFileId(data.files[0].id);
        setCurrentView("data");
      }
    } catch (err) {
      console.error("Seed error:", err);
      alert("Failed to load sample datasets.");
    }
  };

  // Loading Screen
  if (isAuthLoading) {
    return (
      <div className="min-h-screen w-screen flex flex-col items-center justify-center bg-background text-foreground space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
        <p className="text-xs font-mono text-muted-foreground">Initializing PES 3850 Platform...</p>
      </div>
    );
  }

  // If Not Authenticated -> Show Login View
  if (!user) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  const selectedFile = files.find((f) => f.id === selectedFileId);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
      {/* Sol Menü / Sidebar */}
      <Sidebar
        currentView={currentView}
        onViewChange={(view) => setCurrentView(view)}
        user={user}
        onLogout={handleLogout}
        onQuickUpload={() => setIsGlobalUploadOpen(true)}
        fileCount={files.length}
      />

      {/* Ana Görünüm Alanı */}
      <main className="flex-1 h-screen overflow-hidden flex flex-col bg-background">
        {/* 1. Veri Yönetimi */}
        {currentView === "data" && (
          <FilesView
            files={files}
            onOpenSpreadsheet={handleOpenSpreadsheet}
            onOpenAnalysis={handleOpenAnalysis}
            onDeleteFile={handleDeleteFile}
            onOpenUpload={() => setIsGlobalUploadOpen(true)}
            onSeedDemo={handleSeedDemo}
          />
        )}

        {/* 2. E-Tablo Görüntüleyici */}
        {currentView === "spreadsheet" && (
          selectedFile ? (
            <FastApiSpreadsheetView
              key={selectedFile.id}
              fileId={selectedFile.id}
              filename={selectedFile.original_name}
              onBack={() => setCurrentView("data")}
              onFileSaved={refreshFiles}
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center bg-card">
              <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4 text-muted-foreground">
                <FileSpreadsheet className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-foreground">No Dataset Selected</h3>
              <p className="text-sm text-muted-foreground max-w-md mt-1 mb-6">
                To view or edit a spreadsheet, select an existing dataset from Data Management or upload a new CSV or Excel file.
              </p>
              <div className="flex items-center space-x-3">
                <Button onClick={() => setCurrentView("data")} variant="outline" className="text-xs h-9">
                  Go to Data Files
                </Button>
                <Button
                  onClick={() => setIsGlobalUploadOpen(true)}
                  className="text-xs h-9 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <Upload className="w-3.5 h-3.5 mr-1.5" />
                  Upload New File
                </Button>
              </div>
            </div>
          )
        )}

        {/* 3. Spor Analitiği (EDA & Risk Prediction) */}
        {currentView === "analysis" && (
          <AnalysisView
            files={files}
            initialFileId={selectedFileId}
          />
        )}

        {/* 4. Ayarlar & Profil */}
        {currentView === "settings" && (
          <SettingsView
            currentUser={user}
            onUserUpdated={(updated) => {
              setUser((prev) => (prev ? { ...prev, ...updated } : prev));
            }}
          />
        )}
      </main>

      {/* Global Yükleme Modalı */}
      <FileUploadDialog
        open={isGlobalUploadOpen}
        onOpenChange={setIsGlobalUploadOpen}
        onUploadSuccess={(fileId) => {
          refreshFiles();
          setSelectedFileId(fileId);
          setCurrentView("spreadsheet");
        }}
      />
    </div>
  );
}
