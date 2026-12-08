"use client";

import React, { useState, useEffect } from "react";
import {
  Search,
  ShieldAlert,
  Loader2,
  History,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EdaView, EdaResult } from "@/components/analysis/eda-view";
import { RiskPredictionView } from "@/components/analysis/risk-prediction-view";
import { AthleteProfilingView } from "@/components/analysis/athlete-profiling-view";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

interface AnalysisViewProps {
  files: Array<{ id: string; original_name: string; row_count: number; column_count: number }>;
  initialFileId?: string | null;
}

export function AnalysisView({ files, initialFileId }: AnalysisViewProps) {
  const [selectedFileId, setSelectedFileId] = useState<string>(
    initialFileId || (files.length > 0 ? files[0].id : "")
  );

  const [activeTab, setActiveTab] = useState<string>("eda");
  const [isLoadingEda, setIsLoadingEda] = useState<boolean>(false);
  const [edaData, setEdaData] = useState<EdaResult | null>(null);
  const [edaError, setEdaError] = useState<string | null>(null);

  // History state
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [historyRuns, setHistoryRuns] = useState<Array<any>>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);

  const currentFile = files.find((f) => f.id === selectedFileId);

  // Load EDA when file changes
  useEffect(() => {
    if (!selectedFileId) return;

    let cancelled = false;
    setIsLoadingEda(true);
    setEdaError(null);

    fetch("/api/analysis/eda", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ file_id: selectedFileId }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to compute exploratory data analysis.");
        return res.json();
      })
      .then((data) => {
        if (!cancelled) {
          setEdaData(data);
          setIsLoadingEda(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setEdaError(err instanceof Error ? err.message : "Analysis error");
          setIsLoadingEda(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedFileId]);

  const loadHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const res = await fetch("/api/analysis/history");
      const data = await res.json();
      setHistoryRuns(data.runs || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleOpenHistory = () => {
    setIsHistoryOpen(true);
    loadHistory();
  };

  const columns = edaData ? edaData.columns.map((c) => c.name) : [];

  return (
    <div className="flex-1 h-screen overflow-y-auto bg-muted/10 p-6 space-y-6">
      {/* Top Bar: Title, Dataset Selector, and History Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Sports Analytics & Modeling
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Honest evaluation, sports science guardrails, and data profiling aligned with PES 3850 standards.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          {/* File Selector */}
          <div className="flex items-center space-x-2">
            <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap">
              Active Dataset:
            </span>
            <select
              value={selectedFileId}
              onChange={(e) => setSelectedFileId(e.target.value)}
              className="h-8 text-xs border border-border rounded px-2.5 bg-background font-mono min-w-[200px]"
            >
              {files.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.original_name} ({f.row_count} rows)
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenHistory}
            className="h-8 text-xs border-border"
          >
            <History className="w-3.5 h-3.5 mr-1.5" />
            Analysis History
          </Button>
        </div>
      </div>

      {/* Main Tabs: Know Your Data & Predict a Risk */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-muted p-1">
          <TabsTrigger value="eda" className="text-xs">
            <Search className="w-3.5 h-3.5 mr-1.5" />
            Know Your Data (EDA)
          </TabsTrigger>
          <TabsTrigger value="predict" className="text-xs">
            <ShieldAlert className="w-3.5 h-3.5 mr-1.5" />
            Predict a Risk (Classification & Guardrails)
          </TabsTrigger>
          <TabsTrigger value="profile" className="text-xs">
            <Users className="w-3.5 h-3.5 mr-1.5" />
            Athlete Profiling (K-Means & PCA)
          </TabsTrigger>
        </TabsList>

        {/* 1. Know Your Data Tab */}
        <TabsContent value="eda" className="space-y-4">
          {isLoadingEda ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-3 text-muted-foreground">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
              <p className="text-xs font-mono">Profiling data types, missing values, outliers, and correlations...</p>
            </div>
          ) : edaError ? (
            <div className="p-6 text-center text-xs text-red-600 bg-red-50 dark:bg-red-950/20 rounded-xl border border-red-200">
              {edaError}
            </div>
          ) : edaData ? (
            <EdaView data={edaData} />
          ) : null}
        </TabsContent>

        {/* 2. Predict a Risk Tab */}
        <TabsContent value="predict" className="space-y-4">
          {currentFile && (
            <RiskPredictionView
              fileId={currentFile.id}
              filename={currentFile.original_name}
              columns={columns}
              columnsInfo={edaData?.columns || []}
            />
          )}
        </TabsContent>

        {/* 3. Athlete Profiling (K-Means & PCA) Tab */}
        <TabsContent value="profile" className="space-y-4">
          {currentFile && (
            <AthleteProfilingView
              fileId={currentFile.id}
              filename={currentFile.original_name}
              columns={columns}
            />
          )}
        </TabsContent>
      </Tabs>

      {/* History Dialog */}
      <Dialog open={isHistoryOpen} onOpenChange={setIsHistoryOpen}>
        <DialogContent className="sm:max-w-xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold flex items-center space-x-2">
              <History className="w-4 h-4 text-emerald-600" />
              <span>Analysis History</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              All previously executed model evaluations are persisted in the local SQLite database.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1 -mr-1">
            {isLoadingHistory ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin mx-auto text-emerald-600 mb-2" />
                Loading history...
              </div>
            ) : historyRuns.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                No analysis runs recorded yet.
              </div>
            ) : (
              historyRuns.map((run) => (
                <div
                  key={run.id}
                  className="p-3 rounded-lg border border-border bg-card space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">
                      {run.filename} • {run.target_column}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {new Date(run.created_at).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <div className="flex items-center space-x-3 text-[11px] text-muted-foreground">
                    <span>Algorithm: <strong>{run.algorithm?.replace("_", " ")}</strong></span>
                    {run.summary?.model_metrics && (
                      <>
                        <span>•</span>
                        <span>PR-AUC: <strong>{run.summary.model_metrics.pr_auc}</strong></span>
                        <span>•</span>
                        <span>F1: <strong>{run.summary.model_metrics.f1_score}</strong></span>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
