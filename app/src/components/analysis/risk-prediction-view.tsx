"use client";

import React, { useState, useEffect } from "react";
import {
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  Info,
  CheckCircle2,
  FileText,
  Download,
  Loader2,
  Sliders,
  ChevronDown,
  ChevronUp,
  Check,
  Trophy,
  GitBranch,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ColumnStat } from "./eda-view";

interface RiskPredictionViewProps {
  fileId: string;
  filename: string;
  columns: string[];
  columnsInfo?: ColumnStat[];
}

interface LeaderboardItem {
  rank: number;
  model_id: string;
  model_name: string;
  description: string;
  pr_auc: number;
  f1_score: number;
  recall: number;
  precision: number;
  raw_accuracy: number;
  confusion_matrix: number[][];
}

interface EvaluationResult {
  algorithm_used: string;
  is_leaderboard?: boolean;
  winner_model_id?: string;
  winner_model_name?: string;
  target_column: string;
  athlete_id_column: string | null;
  feature_columns: string[];
  train_rows: number;
  test_rows: number;
  leaderboard?: LeaderboardItem[];
  models_detail?: Record<
    string,
    {
      model_id: string;
      model_name: string;
      description: string;
      model_metrics: {
        pr_auc: number;
        f1_score: number;
        precision: number;
        recall: number;
        raw_accuracy: number;
        confusion_matrix: number[][];
      };
      feature_importances: Array<{ feature: string; importance: number }>;
      predictions: Array<{ predicted_class: number; predicted_risk_probability: number }>;
    }
  >;
  decision_tree_rules?: string;
  evaluation: {
    model_metrics: {
      pr_auc: number;
      f1_score: number;
      precision: number;
      recall: number;
      raw_accuracy: number;
      confusion_matrix: number[][];
    };
    baseline_metrics: {
      pr_auc: number;
      f1_score: number;
      precision: number;
      recall: number;
      raw_accuracy: number;
      confusion_matrix: number[][];
    };
    hide_raw_accuracy: boolean;
    feature_importances: Array<{ feature: string; importance: number }>;
  };
  guardrails: Array<{
    id: number;
    name: string;
    level: "info" | "warning" | "danger" | "success";
    title: string;
    message: string;
  }>;
  predictions: Array<{
    predicted_class: number;
    predicted_risk_probability: number;
  }>;
}

export function RiskPredictionView({
  fileId,
  filename,
  columns,
  columnsInfo = [],
}: RiskPredictionViewProps) {
  // Setup state
  const [targetColumn, setTargetColumn] = useState<string>("");
  const [athleteIdColumn, setAthleteIdColumn] = useState<string>("");
  const [algorithm, setAlgorithm] = useState<string>("leaderboard");
  const [splitRatio, setSplitRatio] = useState<number>(0.20);
  const [balanceClasses, setBalanceClasses] = useState<boolean>(true);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  // Active selected model in leaderboard
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);

  // Thresholding state for continuous / multi-value targets
  const [thresholdMode, setThresholdMode] = useState<"top25" | "median" | "custom">("top25");
  const [customThreshold, setCustomThreshold] = useState<string>("");

  // Suggested algorithm from FastAPI
  const [suggestion, setSuggestion] = useState<{
    algorithm: string;
    reason: string;
    suggested_features?: string[];
  } | null>(null);

  // Run status
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [result, setResult] = useState<EvaluationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Exports
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);

  // Auto-detect initial columns
  useEffect(() => {
    if (columns.length > 0) {
      const detectedTarget =
        columns.find((c) => /risk|injury|strain|label|target|flag/i.test(c)) ||
        columns[columns.length - 1];
      const detectedAthlete = columns.find((c) => /athlete|player|subject|user_id/i.test(c)) || "";

      setTargetColumn(detectedTarget);
      setAthleteIdColumn(detectedAthlete);

      const features = columns.filter((c) => c !== detectedTarget && c !== detectedAthlete);
      setSelectedFeatures(features);
    }
  }, [columns]);

  // Request algorithm suggestion from FastAPI
  useEffect(() => {
    if (!targetColumn || !fileId) return;

    fetch("/api/analysis/suggest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ file_id: fileId, target_column: targetColumn }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.algorithm) {
          setSuggestion(data);
          setAlgorithm(data.algorithm);
        }
      })
      .catch((err) => console.error("Suggestion error:", err));
  }, [fileId, targetColumn]);

  const targetColInfo = columnsInfo.find((c) => c.name === targetColumn);
  const isContinuousTarget = targetColInfo
    ? targetColInfo.unique_count > 2 && (targetColInfo.inferred_type === "numerical" || targetColInfo.stats !== undefined)
    : false;

  const p75 = targetColInfo?.stats?.p75 ?? (targetColInfo?.stats?.mean ?? 0);
  const median = targetColInfo?.stats?.median ?? (targetColInfo?.stats?.mean ?? 0);

  const activeThreshold = isContinuousTarget
    ? thresholdMode === "top25"
      ? p75
      : thresholdMode === "median"
      ? median
      : customThreshold !== "" && !isNaN(Number(customThreshold))
      ? Number(customThreshold)
      : p75
    : null;

  const availableFeatures = columns.filter((c) => c !== targetColumn && c !== athleteIdColumn);

  const handleToggleFeature = (col: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(col) ? prev.filter((f) => f !== col) : [...prev, col]
    );
  };

  const handleSelectAllFeatures = () => {
    setSelectedFeatures(availableFeatures);
  };

  const handleDeselectAllFeatures = () => {
    setSelectedFeatures([]);
  };

  const handleRunEvaluation = async () => {
    if (!targetColumn) {
      setError("Please designate an outcome target column.");
      return;
    }

    setIsRunning(true);
    setError(null);

    try {
      const res = await fetch("/api/analysis/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file_id: fileId,
          target_column: targetColumn,
          athlete_id_column: athleteIdColumn || undefined,
          algorithm,
          feature_columns: selectedFeatures.length > 0 ? selectedFeatures : undefined,
          split_ratio: splitRatio,
          balance_classes: balanceClasses,
          target_threshold: activeThreshold,
          target_threshold_type: thresholdMode,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Model evaluation failed.");

      setResult(data);
      if (data.winner_model_id) {
        setSelectedModelId(data.winner_model_id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred during evaluation.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleExportPdf = async () => {
    if (!result) return;
    setIsExportingPdf(true);
    try {
      const res = await fetch("/api/export/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename,
          target_column: result.target_column,
          algorithm: result.algorithm_used,
          model_metrics: result.evaluation.model_metrics,
          baseline_metrics: result.evaluation.baseline_metrics,
          guardrails: result.guardrails,
        }),
      });

      if (!res.ok) throw new Error("Failed to generate PDF report.");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Risk_Evaluation_${filename}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("PDF download error: " + String(err));
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportCsv = async () => {
    if (!result) return;
    setIsExportingCsv(true);
    try {
      const res = await fetch("/api/export/csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file_id: fileId,
          predictions: result.predictions,
        }),
      });

      if (!res.ok) throw new Error("Failed to generate enriched CSV.");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `predictions_${filename}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("CSV download error: " + String(err));
    } finally {
      setIsExportingCsv(false);
    }
  };

  // Currently inspected model in the result
  const activeModelDetail =
    result?.models_detail && selectedModelId && result.models_detail[selectedModelId]
      ? result.models_detail[selectedModelId]
      : null;

  const displayModelName = activeModelDetail
    ? activeModelDetail.model_name
    : result?.winner_model_name || result?.algorithm_used.replace("_", " ").toUpperCase();

  const displayMetrics = activeModelDetail
    ? activeModelDetail.model_metrics
    : result?.evaluation.model_metrics;

  const displayFeatureImportances = activeModelDetail
    ? activeModelDetail.feature_importances
    : result?.evaluation.feature_importances;

  return (
    <div className="space-y-6">
      {/* 1. Target Question & Setup Card */}
      <Card className="border-border">
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-sm font-bold flex items-center space-x-2">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>Target Question: Predict a Risk</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Designate the target outcome (binary risk or continuous metric with custom cutoff) and athlete identifier column for honest group splitting.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Outcome Target Column</Label>
              <select
                value={targetColumn}
                onChange={(e) => setTargetColumn(e.target.value)}
                className="w-full h-8 text-xs border border-border rounded px-2.5 bg-background font-mono"
              >
                {columns.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold flex items-center justify-between">
                <span>Athlete Identifier Column</span>
                <span className="text-[10px] text-emerald-600 font-normal">Required for Group Split</span>
              </Label>
              <select
                value={athleteIdColumn}
                onChange={(e) => setAthleteIdColumn(e.target.value)}
                className="w-full h-8 text-xs border border-border rounded px-2.5 bg-background font-mono"
              >
                <option value="">-- No Athlete ID (Random Split) --</option>
                {columns.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Continuous Target Binarization / Thresholding Selector */}
          {isContinuousTarget && (
            <div className="p-3 bg-amber-50/60 dark:bg-amber-950/20 rounded-lg border border-amber-300 dark:border-amber-900/50 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <div className="flex items-center space-x-2">
                  <Sliders className="w-4 h-4 text-amber-600" />
                  <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                    Continuous Metric Detected — Define Risk Cutoff Threshold
                  </span>
                </div>
                <span className="text-[10px] text-muted-foreground font-mono">
                  Min: {targetColInfo?.stats?.min} • Median: {median} • Q3: {p75} • Max: {targetColInfo?.stats?.max}
                </span>
              </div>

              <p className="text-[11px] text-muted-foreground">
                Continuous numerical values (such as weekly loads) must be thresholded for binary risk prediction. Choose an acute workload threshold below:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setThresholdMode("top25")}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    thresholdMode === "top25"
                      ? "border-emerald-600 bg-emerald-100/70 dark:bg-emerald-950/60 font-semibold text-emerald-900 dark:text-emerald-200 shadow-xs"
                      : "border-border bg-card text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>Top 25% High Spike</span>
                    {thresholdMode === "top25" && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                  </div>
                  <p className="text-[10px] font-mono text-muted-foreground mt-0.5">≥ {p75} AU (Q3 Cutoff)</p>
                </button>

                <button
                  type="button"
                  onClick={() => setThresholdMode("median")}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    thresholdMode === "median"
                      ? "border-emerald-600 bg-emerald-100/70 dark:bg-emerald-950/60 font-semibold text-emerald-900 dark:text-emerald-200 shadow-xs"
                      : "border-border bg-card text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>Above Median (Top 50%)</span>
                    {thresholdMode === "median" && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                  </div>
                  <p className="text-[10px] font-mono text-muted-foreground mt-0.5">≥ {median} AU (Median)</p>
                </button>

                <div
                  className={`p-2 rounded-lg border flex flex-col justify-between transition-all ${
                    thresholdMode === "custom"
                      ? "border-emerald-600 bg-emerald-100/70 dark:bg-emerald-950/60 font-semibold text-emerald-900 dark:text-emerald-200 shadow-xs"
                      : "border-border bg-card text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <div
                    className="flex items-center justify-between cursor-pointer"
                    onClick={() => setThresholdMode("custom")}
                  >
                    <span>Custom Cutoff</span>
                    {thresholdMode === "custom" && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                  </div>
                  <div className="flex items-center space-x-1 mt-1">
                    <span className="font-mono text-xs">≥</span>
                    <input
                      type="number"
                      placeholder={String(p75)}
                      value={customThreshold}
                      onChange={(e) => {
                        setCustomThreshold(e.target.value);
                        setThresholdMode("custom");
                      }}
                      className="w-full h-6 px-1.5 text-xs bg-background border border-border rounded font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-medium">
                ✓ Risk Definition: <strong>{targetColumn} ≥ {activeThreshold}</strong> → High Risk (Class 1) • Below → Baseline (Class 0)
              </div>
            </div>
          )}

          {targetColInfo && targetColInfo.unique_count === 2 && (
            <div className="flex items-center space-x-1.5 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 p-2 rounded border border-emerald-600/30">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Binary Outcome Detected: Column contains 2 distinct classes (0 and 1). Ready for risk modeling.</span>
            </div>
          )}

          {/* Algorithm Suggestion */}
          {suggestion && (
            <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-lg border border-emerald-500/20 text-xs space-y-1">
              <div className="flex items-center space-x-2">
                <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                  Recommended Algorithm: {suggestion.algorithm.replace("_", " ").toUpperCase()}
                </span>
              </div>
              <p className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80">
                &ldquo;{suggestion.reason}&rdquo;
              </p>
            </div>
          )}

          {/* Advanced Parameters Toggle */}
          <div>
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-xs font-medium text-muted-foreground hover:text-foreground flex items-center space-x-1"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Customize Model Hyperparameters & Features</span>
              {showAdvanced ? <ChevronUp className="w-3.5 h-3.5 ml-1" /> : <ChevronDown className="w-3.5 h-3.5 ml-1" />}
            </button>

            {showAdvanced && (
              <div className="mt-3 p-4 rounded-lg border border-border bg-muted/20 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <Label className="text-xs">Algorithm Architecture</Label>
                    <select
                      value={algorithm}
                      onChange={(e) => setAlgorithm(e.target.value)}
                      className="w-full h-8 text-xs border border-border rounded px-2 bg-background font-mono"
                    >
                      <option value="leaderboard">🏆 5-Model Leaderboard (Run & Rank All Families)</option>
                      <option value="random_forest">🌲 Random Forest (Ensemble Voting)</option>
                      <option value="gradient_boosting">🚀 Gradient Boosting (HistGradientBoosting)</option>
                      <option value="decision_tree">🌳 Decision Tree (Single Flowchart)</option>
                      <option value="logistic_regression">📈 Logistic Regression (Linear Log-Odds)</option>
                      <option value="ridge">⚖️ Ridge Classifier (L2 Regularized)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">Test Split Ratio: {Math.round(splitRatio * 100)}%</Label>
                    <input
                      type="range"
                      min="0.10"
                      max="0.40"
                      step="0.05"
                      value={splitRatio}
                      onChange={(e) => setSplitRatio(parseFloat(e.target.value))}
                      className="w-full mt-2"
                    />
                  </div>

                  <div className="space-y-1 flex flex-col justify-center">
                    <label className="flex items-center space-x-2 cursor-pointer mt-3">
                      <input
                        type="checkbox"
                        checked={balanceClasses}
                        onChange={(e) => setBalanceClasses(e.target.checked)}
                        className="rounded border-border text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="text-xs font-medium">Balance Rare Outcomes (Class Weights)</span>
                    </label>
                  </div>
                </div>

                {/* Feature Columns Selection */}
                <div className="space-y-2 pt-2 border-t border-border">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold block">
                      Included Feature Predictors ({selectedFeatures.length} / {availableFeatures.length} selected)
                    </Label>
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={handleSelectAllFeatures}
                        className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Select All
                      </button>
                      <span className="text-muted-foreground text-[10px]">•</span>
                      <button
                        type="button"
                        onClick={handleDeselectAllFeatures}
                        className="text-[11px] font-medium text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                      >
                        Deselect All
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {availableFeatures.map((col) => {
                      const isChecked = selectedFeatures.includes(col);
                      return (
                        <button
                          key={col}
                          type="button"
                          onClick={() => handleToggleFeature(col)}
                          className={`p-1.5 rounded border text-[11px] font-mono text-left truncate flex items-center justify-between transition-all ${
                            isChecked
                              ? "bg-emerald-500/10 border-emerald-600 text-emerald-800 dark:text-emerald-300 font-medium"
                              : "bg-card border-border text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          <span className="truncate">{col}</span>
                          {isChecked && <Check className="w-3 h-3 text-emerald-600 shrink-0 ml-1" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 text-xs text-red-600 bg-red-50 dark:bg-red-950/30 rounded border border-red-200 dark:border-red-900">
              {error}
            </div>
          )}

          {/* Run Button */}
          <div className="pt-2">
            <Button
              onClick={handleRunEvaluation}
              disabled={isRunning}
              className="h-9 px-6 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs"
            >
              {isRunning ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                  Running 5-Model Benchmark...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 mr-2" />
                  Run Honest Evaluation {algorithm === "leaderboard" && "(5-Model Leaderboard)"}
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 2. Results & Guardrails Alerts */}
      {result && (
        <div className="space-y-5 animate-in fade-in duration-300">
          {/* Guardrails Banners */}
          <div className="space-y-2">
            {result.guardrails.map((g) => {
              let bannerStyle = "bg-muted border-border text-foreground";
              let Icon = Info;

              if (g.level === "danger") {
                bannerStyle = "bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-900 text-red-800 dark:text-red-200";
                Icon = AlertTriangle;
              } else if (g.level === "warning") {
                bannerStyle = "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-900 text-amber-800 dark:text-amber-200";
                Icon = AlertTriangle;
              } else if (g.level === "success") {
                bannerStyle = "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200";
                Icon = CheckCircle2;
              } else {
                bannerStyle = "bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-900 text-blue-800 dark:text-blue-200";
                Icon = Info;
              }

              return (
                <div
                  key={g.id}
                  className={`p-3 rounded-lg border flex items-start space-x-2.5 text-xs ${bannerStyle}`}
                >
                  <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <h5 className="font-semibold">{g.title}</h5>
                    <p className="text-[11px] opacity-90 mt-0.5">{g.message}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 5-Model Leaderboard Table Card (Week 4 Core Feature) */}
          {result.leaderboard && result.leaderboard.length > 0 && (
            <Card className="border-border">
              <CardHeader className="pb-3 border-b border-border">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-bold flex items-center space-x-2">
                      <Trophy className="w-4 h-4 text-amber-500" />
                      <span>5-Model Family Leaderboard (Week 4 Benchmark)</span>
                    </CardTitle>
                    <CardDescription className="text-xs">
                      All 5 models trained on the same {result.train_rows} training rows and evaluated on {result.test_rows} holdout test rows.
                    </CardDescription>
                  </div>
                  <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-full border border-emerald-600/30">
                    🥇 Top Performer: <strong>{result.winner_model_name}</strong>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/50 border-b border-border text-muted-foreground font-medium">
                    <tr>
                      <th className="px-3 py-2 w-16 text-center">Rank</th>
                      <th className="px-3 py-2">Model Family</th>
                      <th className="px-3 py-2 text-center">PR-AUC</th>
                      <th className="px-3 py-2 text-center">F1-Score</th>
                      <th className="px-3 py-2 text-center">Recall</th>
                      <th className="px-3 py-2 text-center">Precision</th>
                      <th className="px-3 py-2 text-center">Raw Accuracy</th>
                      <th className="px-3 py-2 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {result.leaderboard.map((m) => {
                      const isSelected = selectedModelId === m.model_id;
                      const isWinner = m.rank === 1;

                      return (
                        <tr
                          key={m.model_id}
                          onClick={() => setSelectedModelId(m.model_id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? "bg-emerald-50/70 dark:bg-emerald-950/40 font-medium"
                              : "hover:bg-muted/50"
                          }`}
                        >
                          <td className="px-3 py-2 text-center font-bold">
                            {m.rank === 1 ? "🥇 #1" : m.rank === 2 ? "🥈 #2" : m.rank === 3 ? "🥉 #3" : `#${m.rank}`}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center space-x-2">
                              <span className="font-semibold text-foreground">{m.model_name}</span>
                              {isWinner && (
                                <span className="text-[10px] bg-emerald-600 text-white px-1.5 py-0.2 rounded font-bold font-mono">
                                  Winner
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-muted-foreground line-clamp-1">{m.description}</p>
                          </td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {m.pr_auc.toFixed(3)}
                          </td>
                          <td className="px-3 py-2 text-center font-mono">
                            {m.f1_score.toFixed(3)}
                          </td>
                          <td className="px-3 py-2 text-center font-mono text-muted-foreground">
                            {m.recall.toFixed(3)}
                          </td>
                          <td className="px-3 py-2 text-center font-mono text-muted-foreground">
                            {m.precision.toFixed(3)}
                          </td>
                          <td className="px-3 py-2 text-center font-mono text-muted-foreground">
                            {m.raw_accuracy.toFixed(3)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Button
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className={`h-6 text-[10px] px-2 ${isSelected ? "bg-emerald-600 text-white" : ""}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedModelId(m.model_id);
                              }}
                            >
                              {isSelected ? "Inspecting" : "View Details"}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}

                    {/* Dummy Baseline Row */}
                    <tr className="bg-muted/30 text-muted-foreground">
                      <td className="px-3 py-2 text-center font-mono text-[11px]">-</td>
                      <td className="px-3 py-2">
                        <span className="font-medium text-foreground">Dummy Classifier (Majority Baseline)</span>
                        <p className="text-[10px]">Uninformative baseline (always guesses majority class)</p>
                      </td>
                      <td className="px-3 py-2 text-center font-mono">
                        {result.evaluation.baseline_metrics.pr_auc.toFixed(3)}
                      </td>
                      <td className="px-3 py-2 text-center font-mono">
                        {result.evaluation.baseline_metrics.f1_score.toFixed(3)}
                      </td>
                      <td className="px-3 py-2 text-center font-mono">
                        {result.evaluation.baseline_metrics.recall.toFixed(3)}
                      </td>
                      <td className="px-3 py-2 text-center font-mono">
                        {result.evaluation.baseline_metrics.precision.toFixed(3)}
                      </td>
                      <td className="px-3 py-2 text-center font-mono">
                        {result.evaluation.baseline_metrics.raw_accuracy.toFixed(3)}
                      </td>
                      <td className="px-3 py-2 text-right text-[10px] font-mono">Baseline</td>
                    </tr>
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}

          {/* Decision Tree Transparent Rules View (if inspecting Decision Tree or Tree rules available) */}
          {(selectedModelId === "decision_tree" || algorithm === "decision_tree") && result.decision_tree_rules && (
            <Card className="border-border">
              <CardHeader className="pb-3 border-b border-border">
                <CardTitle className="text-sm font-bold flex items-center space-x-2">
                  <GitBranch className="w-4 h-4 text-emerald-600" />
                  <span>Decision Tree Flowchart (Transparent Rule Extraction)</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Exact if/else branching rules learned by the Decision Tree. Transparent and fully verifiable by coaches without black-box opacity.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-3">
                <pre className="p-3 bg-muted/60 rounded-lg text-xs font-mono overflow-x-auto text-foreground leading-relaxed border border-border">
                  {result.decision_tree_rules}
                </pre>
              </CardContent>
            </Card>
          )}

          {/* Model vs Majority Baseline Comparison Card */}
          <Card className="border-border">
            <CardHeader className="pb-3 border-b border-border">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center space-x-2">
                    <span>Model vs Majority Baseline Comparison: {displayModelName}</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Training set: {result.train_rows} rows • Holdout test set: {result.test_rows} rows
                  </CardDescription>
                </div>

                {/* Export Buttons */}
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportPdf}
                    disabled={isExportingPdf}
                    className="h-7 text-xs border-emerald-600/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  >
                    <FileText className="w-3.5 h-3.5 mr-1" />
                    {isExportingPdf ? "Exporting..." : "Executive Summary PDF"}
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportCsv}
                    disabled={isExportingCsv}
                    className="h-7 text-xs border-border"
                  >
                    <Download className="w-3.5 h-3.5 mr-1" />
                    {isExportingCsv ? "Exporting..." : "Enriched CSV"}
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-4 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Left: Active Model */}
                <div className="p-4 rounded-xl border-2 border-emerald-600/40 bg-emerald-50/20 dark:bg-emerald-950/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Active Model: {displayModelName}
                    </span>
                    {selectedModelId === result.winner_model_id && (
                      <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded font-mono font-bold">
                        Leaderboard Winner
                      </span>
                    )}
                  </div>

                  <div className="space-y-2 font-mono text-xs">
                    <div className="flex items-center justify-between p-2 rounded bg-background border">
                      <span className="font-sans font-semibold">PR-AUC (Primary Metric):</span>
                      <strong className="text-base text-emerald-600">
                        {displayMetrics?.pr_auc.toFixed(3)}
                      </strong>
                    </div>

                    <div className="flex items-center justify-between p-1.5">
                      <span className="font-sans text-muted-foreground">F1-Score:</span>
                      <strong>{displayMetrics?.f1_score.toFixed(3)}</strong>
                    </div>

                    <div className="flex items-center justify-between p-1.5">
                      <span className="font-sans text-muted-foreground">Recall (Sensitivity):</span>
                      <strong>{displayMetrics?.recall.toFixed(3)}</strong>
                    </div>

                    <div className="flex items-center justify-between p-1.5">
                      <span className="font-sans text-muted-foreground">Precision (Positive Predictive Value):</span>
                      <strong>{displayMetrics?.precision.toFixed(3)}</strong>
                    </div>

                    {!result.evaluation.hide_raw_accuracy && (
                      <div className="flex items-center justify-between p-1.5 border-t border-border/50">
                        <span className="font-sans text-muted-foreground">Raw Accuracy:</span>
                        <span>{displayMetrics?.raw_accuracy.toFixed(3)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Dummy Majority Baseline */}
                <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Dummy Baseline (Majority Class)
                    </span>
                    <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded font-mono">
                      Uninformative
                    </span>
                  </div>

                  <div className="space-y-2 font-mono text-xs text-muted-foreground">
                    <div className="flex items-center justify-between p-2 rounded bg-background border">
                      <span className="font-sans font-semibold text-foreground">PR-AUC (Prevalence Base Rate):</span>
                      <strong className="text-base text-foreground">
                        {result.evaluation.baseline_metrics.pr_auc.toFixed(3)}
                      </strong>
                    </div>

                    <div className="flex items-center justify-between p-1.5">
                      <span className="font-sans">F1-Score:</span>
                      <span>{result.evaluation.baseline_metrics.f1_score.toFixed(3)}</span>
                    </div>

                    <div className="flex items-center justify-between p-1.5">
                      <span className="font-sans">Recall (Sensitivity):</span>
                      <span>{result.evaluation.baseline_metrics.recall.toFixed(3)}</span>
                    </div>

                    <div className="flex items-center justify-between p-1.5">
                      <span className="font-sans">Precision (Positive Predictive Value):</span>
                      <span>{result.evaluation.baseline_metrics.precision.toFixed(3)}</span>
                    </div>

                    {!result.evaluation.hide_raw_accuracy && (
                      <div className="flex items-center justify-between p-1.5 border-t border-border/50">
                        <span className="font-sans">Raw Accuracy:</span>
                        <span>{result.evaluation.baseline_metrics.raw_accuracy.toFixed(3)}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Confusion Matrix */}
              {displayMetrics?.confusion_matrix && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <h4 className="text-xs font-semibold text-muted-foreground">
                    Confusion Matrix (Holdout Test Set) — {displayModelName}
                  </h4>
                  <div className="max-w-xs font-mono text-xs">
                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="p-3 bg-muted/50 rounded-lg border">
                        <span className="text-[10px] text-muted-foreground block font-sans">True Negative (TN)</span>
                        <strong className="text-sm">{displayMetrics.confusion_matrix[0]?.[0] ?? 0}</strong>
                      </div>
                      <div className="p-3 bg-red-50 dark:bg-red-950/30 rounded-lg border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300">
                        <span className="text-[10px] block font-sans">False Positive (FP)</span>
                        <strong className="text-sm">{displayMetrics.confusion_matrix[0]?.[1] ?? 0}</strong>
                      </div>
                      <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300">
                        <span className="text-[10px] block font-sans">Missed Risk (FN)</span>
                        <strong className="text-sm">{displayMetrics.confusion_matrix[1]?.[0] ?? 0}</strong>
                      </div>
                      <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300">
                        <span className="text-[10px] block font-sans">Identified Risk (TP)</span>
                        <strong className="text-sm">{displayMetrics.confusion_matrix[1]?.[1] ?? 0}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Feature Importance */}
              {displayFeatureImportances && displayFeatureImportances.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <h4 className="text-xs font-semibold text-muted-foreground">
                    Predictor Feature Importances — {displayModelName}
                  </h4>
                  <div className="space-y-1.5 max-w-md">
                    {displayFeatureImportances.map((item) => (
                      <div key={item.feature} className="flex items-center space-x-2 text-xs">
                        <span className="w-36 font-mono text-[11px] truncate">{item.feature}</span>
                        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            style={{ width: `${Math.min(item.importance * 100 * 2.5, 100)}%` }}
                            className="h-full bg-emerald-600 rounded-full"
                          />
                        </div>
                        <span className="font-mono text-[10px] text-muted-foreground w-12 text-right">
                          {(item.importance * 100).toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
