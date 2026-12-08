"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Users,
  Layers,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  Sliders,
  ChevronDown,
  ChevronUp,
  BarChart2,
  Activity,
  FileCheck2,
  ArrowUpDown,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export interface ClusterProfile {
  cluster_id: number;
  cluster_name: string;
  phenotype_name: string;
  color: string;
  count: number;
  percentage: number;
  avg_silhouette: number;
  top_positive: Array<{ feature: string; z_score: number }>;
  top_negative: Array<{ feature: string; z_score: number }>;
  feature_deviations: Array<{
    feature: string;
    mean_val: number;
    squad_mean: number;
    z_score: number;
  }>;
}

export interface AthleteRecord {
  athlete_id: string;
  cluster_id: number;
  cluster_name: string;
  pc1: number;
  pc2: number;
  silhouette: number;
  distance_to_centroid: number;
  is_borderline: boolean;
  boundary_ratio: number;
  held_out_value?: string;
}

export interface ClusteringResult {
  athlete_count: number;
  feature_count: number;
  active_features: string[];
  chosen_k: number;
  best_k_recommended: number;
  silhouette_score: number;
  noise_silhouette: number;
  gain_over_noise: number;
  pca_scree: Array<{
    component: string;
    variance_ratio: number;
    variance_percent: number;
    cumulative_percent: number;
  }>;
  pc_loadings: Record<
    string,
    {
      name: string;
      variance_percent: number;
      top_features: Array<{ feature: string; loading: number; abs_loading: number }>;
    }
  >;
  k_diagnostics: Array<{ k: number; inertia: number; silhouette: number }>;
  cluster_profiles: ClusterProfile[];
  athlete_records: AthleteRecord[];
  held_out_breakdown: any;
  guardrails: Array<{
    name: string;
    level: "success" | "info" | "warning" | "danger";
    title: string;
    message: string;
  }>;
}

interface AthleteProfilingViewProps {
  fileId: string;
  columns: string[];
  filename?: string;
}

export function AthleteProfilingView({ fileId, columns, filename }: AthleteProfilingViewProps) {
  const [athleteIdCol, setAthleteIdCol] = useState<string>("");
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [heldOutCol, setHeldOutCol] = useState<string>("");
  const [kChoice, setKChoice] = useState<number | null>(null);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ClusteringResult | null>(null);

  // Selected athlete for 2D inspect tooltip
  const [selectedAthlete, setSelectedAthlete] = useState<AthleteRecord | null>(null);
  const [rosterSearch, setRosterSearch] = useState<string>("");
  const [filterCluster, setFilterCluster] = useState<number | "all">("all");

  // Auto-detect columns
  useEffect(() => {
    if (!columns || columns.length === 0) return;

    // Detect athlete id
    const detectedId = columns.find((c) =>
      ["athlete_id", "athlete", "player_id", "player", "name", "id"].includes(c.toLowerCase())
    );
    setAthleteIdCol(detectedId || "");

    // Detect held-out outcome column (e.g. match_minutes, position, previous_injury)
    const detectedHeld = columns.find((c) =>
      ["match_minutes", "position", "previous_injury", "injury_risk", "reinjury_risk", "status"].includes(
        c.toLowerCase()
      )
    );
    setHeldOutCol(detectedHeld || "");

    // Numeric features excluding ID and held-out
    const features = columns.filter((c) => c !== detectedId && c !== detectedHeld);
    setSelectedFeatures(features);
    setResult(null);
  }, [fileId, columns]);

  const handleSelectAll = () => {
    const available = columns.filter((c) => c !== athleteIdCol && c !== heldOutCol);
    setSelectedFeatures(available);
  };

  const handleDeselectAll = () => {
    setSelectedFeatures([]);
  };

  const handleToggleFeature = (col: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const handleRunClustering = async (overrideK?: number) => {
    if (selectedFeatures.length < 2) {
      setError("Please select at least 2 feature columns for athlete profiling.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/analysis/cluster", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file_id: fileId,
          feature_columns: selectedFeatures,
          athlete_id_column: athleteIdCol || undefined,
          k_clusters: overrideK !== undefined ? overrideK : kChoice || undefined,
          held_out_column: heldOutCol || undefined,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      const data: ClusteringResult = await res.json();
      setResult(data);
      if (kChoice === null) {
        setKChoice(data.chosen_k);
      }
      if (data.athlete_records.length > 0) {
        setSelectedAthlete(data.athlete_records[0]);
      }
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Clustering failed.");
    } finally {
      setIsLoading(false);
    }
  };

  // 2D PCA plot coordinate scaling
  const plotDimensions = { width: 540, height: 380, padding: 40 };
  const { minX, maxX, minY, maxY } = useMemo(() => {
    if (!result || result.athlete_records.length === 0) {
      return { minX: -3, maxX: 3, minY: -3, maxY: 3 };
    }
    const xs = result.athlete_records.map((a) => a.pc1);
    const ys = result.athlete_records.map((a) => a.pc2);
    const pad = 0.5;
    return {
      minX: Math.min(...xs) - pad,
      maxX: Math.max(...xs) + pad,
      minY: Math.min(...ys) - pad,
      maxY: Math.max(...ys) + pad,
    };
  }, [result]);

  const scaleX = (x: number) => {
    const span = maxX - minX || 1;
    return (
      plotDimensions.padding +
      ((x - minX) / span) * (plotDimensions.width - 2 * plotDimensions.padding)
    );
  };

  const scaleY = (y: number) => {
    const span = maxY - minY || 1;
    return (
      plotDimensions.height -
      plotDimensions.padding -
      ((y - minY) / span) * (plotDimensions.height - 2 * plotDimensions.padding)
    );
  };

  // Filtered roster athletes
  const filteredAthletes = useMemo(() => {
    if (!result) return [];
    return result.athlete_records.filter((a) => {
      const matchSearch =
        rosterSearch === "" || a.athlete_id.toLowerCase().includes(rosterSearch.toLowerCase());
      const matchCluster = filterCluster === "all" || a.cluster_id === filterCluster;
      return matchSearch && matchCluster;
    });
  }, [result, rosterSearch, filterCluster]);

  return (
    <div className="space-y-6">
      {/* Configuration Header Card */}
      <div className="p-5 rounded-xl border border-border bg-card shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Users className="w-4 h-4" />
              </span>
              <h2 className="text-sm font-semibold text-foreground">
                Athlete Phenotyping & Profiling (K-Means & PCA)
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Reduce multidimensional physical test batteries via PCA and cluster athletes into distinct
              physiological phenotypes. Includes automatic noise silhouette verification (ODTÜ PES 3850 Week 7).
            </p>
          </div>

          <Button
            onClick={() => handleRunClustering()}
            disabled={isLoading || selectedFeatures.length < 2}
            className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-xs shrink-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                Clustering & Running PCA...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                Run Athlete Profiling
              </>
            )}
          </Button>
        </div>

        {/* Primary Parameter Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-border">
          {/* Athlete ID Column */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Athlete Identifier Column</Label>
            <select
              value={athleteIdCol}
              onChange={(e) => setAthleteIdCol(e.target.value)}
              className="w-full h-8 text-xs border border-border rounded px-2 bg-background font-mono"
            >
              <option value="">-- Auto Row Index (ATH_01, ...) --</option>
              {columns.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Number of Clusters K */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">Clusters (k)</Label>
              {result && (
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">
                  Peak Sil: k={result.best_k_recommended}
                </span>
              )}
            </div>
            <div className="flex items-center space-x-1">
              {[2, 3, 4, 5, 6].map((k) => {
                const isSelected = (kChoice || result?.chosen_k || 3) === k;
                const isBest = result?.best_k_recommended === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setKChoice(k);
                      if (result) handleRunClustering(k);
                    }}
                    className={`flex-1 h-8 text-xs font-medium rounded border transition-all ${
                      isSelected
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-background border-border text-foreground hover:bg-muted"
                    }`}
                  >
                    k={k}
                    {isBest && <span className="text-[9px] block -mt-1 font-mono">★</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Held-Out Validation Column */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">Held-Out Outcome Column</Label>
              <span className="text-[10px] text-muted-foreground">Rule 3 Check</span>
            </div>
            <select
              value={heldOutCol}
              onChange={(e) => setHeldOutCol(e.target.value)}
              className="w-full h-8 text-xs border border-border rounded px-2 bg-background font-mono"
            >
              <option value="">-- None (No Held-Out Variable) --</option>
              {columns
                .filter((c) => c !== athleteIdCol)
                .map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {/* Feature Predictor Selection Collapsible */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="text-xs font-medium text-muted-foreground hover:text-foreground flex items-center space-x-1"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Select Standardized Test Features ({selectedFeatures.length} included)</span>
            {showAdvanced ? <ChevronUp className="w-3.5 h-3.5 ml-1" /> : <ChevronDown className="w-3.5 h-3.5 ml-1" />}
          </button>

          {showAdvanced && (
            <div className="mt-3 p-4 rounded-lg border border-border bg-muted/20 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Tick physical tests and metrics to standardize and cluster:
                </span>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-muted-foreground text-[10px]">•</span>
                  <button
                    type="button"
                    onClick={handleDeselectAll}
                    className="text-[11px] font-medium text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {columns
                  .filter((c) => c !== athleteIdCol && c !== heldOutCol)
                  .map((col) => {
                    const isChecked = selectedFeatures.includes(col);
                    return (
                      <label
                        key={col}
                        className={`flex items-center space-x-1.5 p-1.5 rounded border text-[11px] cursor-pointer transition-colors ${
                          isChecked
                            ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-600/50 text-emerald-900 dark:text-emerald-200"
                            : "bg-background border-border text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleFeature(col)}
                          className="rounded border-border text-emerald-600 focus:ring-emerald-500 w-3 h-3"
                        />
                        <span className="font-mono truncate" title={col}>
                          {col}
                        </span>
                      </label>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-xl border border-red-500/20 bg-red-50 dark:bg-red-950/30 text-xs text-red-600 dark:text-red-400 flex items-start space-x-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-semibold block">Clustering Execution Error</span>
            <p>{error}</p>
          </div>
        </div>
      )}

      {/* Results Section */}
      {result && (
        <div className="space-y-6">
          {/* Guardrails Banners */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {result.guardrails.map((g, idx) => {
              const isSuccess = g.level === "success";
              const isWarning = g.level === "warning" || g.level === "danger";

              return (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl border flex flex-col justify-between text-xs transition-all ${
                    isSuccess
                      ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-600/30 text-emerald-900 dark:text-emerald-200"
                      : isWarning
                      ? "bg-amber-50/60 dark:bg-amber-950/20 border-amber-500/30 text-amber-900 dark:text-amber-200"
                      : "bg-blue-50/60 dark:bg-blue-950/20 border-blue-500/30 text-blue-900 dark:text-blue-200"
                  }`}
                >
                  <div className="flex items-start space-x-2">
                    {isSuccess ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : isWarning ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider opacity-70 block">
                        {g.name}
                      </span>
                      <h4 className="font-semibold text-xs leading-tight">{g.title}</h4>
                      <p className="text-[11px] opacity-90 leading-relaxed mt-1">{g.message}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Main Content Grid: 2D PCA Scatter & Phenotype Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: 2D PCA Interactive Map */}
            <div className="lg:col-span-7 p-5 rounded-xl border border-border bg-card shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-foreground flex items-center space-x-1.5">
                    <Activity className="w-4 h-4 text-emerald-600" />
                    <span>2D PCA Phenotype Map (PC1 vs PC2)</span>
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Athletes plotted across the top 2 principal components. Point color denotes assigned cluster.
                  </p>
                </div>

                <div className="flex items-center space-x-2 text-[11px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-muted border border-border">
                    PC1: {result.pca_scree[0]?.variance_percent}%
                  </span>
                  <span className="px-2 py-0.5 rounded bg-muted border border-border">
                    PC2: {result.pca_scree[1]?.variance_percent}%
                  </span>
                </div>
              </div>

              {/* SVG 2D Scatter Chart */}
              <div className="relative border border-border/80 rounded-xl bg-muted/10 p-2 overflow-hidden">
                <svg
                  viewBox={`0 0 ${plotDimensions.width} ${plotDimensions.height}`}
                  className="w-full h-auto select-none"
                >
                  {/* Grid lines */}
                  <line
                    x1={scaleX(0)}
                    y1={plotDimensions.padding}
                    x2={scaleX(0)}
                    y2={plotDimensions.height - plotDimensions.padding}
                    stroke="currentColor"
                    strokeOpacity={0.15}
                    strokeDasharray="4 4"
                  />
                  <line
                    x1={plotDimensions.padding}
                    y1={scaleY(0)}
                    x2={plotDimensions.width - plotDimensions.padding}
                    y2={scaleY(0)}
                    stroke="currentColor"
                    strokeOpacity={0.15}
                    strokeDasharray="4 4"
                  />

                  {/* Axis labels */}
                  <text
                    x={plotDimensions.width - plotDimensions.padding}
                    y={scaleY(0) - 6}
                    textAnchor="end"
                    fill="currentColor"
                    className="text-[10px] font-mono fill-muted-foreground"
                  >
                    PC1 →
                  </text>
                  <text
                    x={scaleX(0) + 6}
                    y={plotDimensions.padding + 10}
                    textAnchor="start"
                    fill="currentColor"
                    className="text-[10px] font-mono fill-muted-foreground"
                  >
                    ↑ PC2
                  </text>

                  {/* Athlete scatter points */}
                  {result.athlete_records.map((athlete, idx) => {
                    const cx = scaleX(athlete.pc1);
                    const cy = scaleY(athlete.pc2);
                    const profile = result.cluster_profiles.find(
                      (c) => c.cluster_id === athlete.cluster_id
                    );
                    const isSelected = selectedAthlete?.athlete_id === athlete.athlete_id;

                    return (
                      <circle
                        key={idx}
                        cx={cx}
                        cy={cy}
                        r={isSelected ? 7 : athlete.is_borderline ? 4.5 : 5}
                        fill={profile?.color || "#10b981"}
                        fillOpacity={isSelected ? 1.0 : athlete.is_borderline ? 0.7 : 0.85}
                        stroke={isSelected ? "#ffffff" : athlete.is_borderline ? "#e11d48" : "#ffffff"}
                        strokeWidth={isSelected ? 2.5 : athlete.is_borderline ? 1.5 : 1}
                        className="cursor-pointer transition-transform hover:scale-125"
                        onClick={() => setSelectedAthlete(athlete)}
                      >
                        <title>
                          {athlete.athlete_id} ({profile?.phenotype_name}) - PC1: {athlete.pc1}, PC2:{" "}
                          {athlete.pc2}
                        </title>
                      </circle>
                    );
                  })}
                </svg>

                {/* Selected Athlete Inspector Pill */}
                {selectedAthlete && (
                  <div className="mt-2 p-2.5 rounded-lg border border-border bg-card/90 backdrop-blur-xs flex items-center justify-between text-xs">
                    <div className="flex items-center space-x-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{
                          backgroundColor:
                            result.cluster_profiles.find(
                              (c) => c.cluster_id === selectedAthlete.cluster_id
                            )?.color || "#10b981",
                        }}
                      />
                      <div>
                        <span className="font-bold text-foreground">
                          {selectedAthlete.athlete_id}
                        </span>
                        <span className="text-muted-foreground ml-2">
                          {
                            result.cluster_profiles.find(
                              (c) => c.cluster_id === selectedAthlete.cluster_id
                            )?.phenotype_name
                          }
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 text-[11px] font-mono text-muted-foreground">
                      <span>PC1: {selectedAthlete.pc1}</span>
                      <span>PC2: {selectedAthlete.pc2}</span>
                      <span>Sil: {selectedAthlete.silhouette}</span>
                      {selectedAthlete.is_borderline && (
                        <span className="text-rose-600 font-semibold">⚠ Borderline Athlete</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Cluster Phenotype Profiles */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground flex items-center space-x-1.5">
                  <Layers className="w-4 h-4 text-emerald-600" />
                  <span>Identified Phenotypes ({result.chosen_k} Clusters)</span>
                </h3>
                <span className="text-xs text-muted-foreground font-mono">
                  Silhouette: {result.silhouette_score}
                </span>
              </div>

              <div className="space-y-3">
                {result.cluster_profiles.map((cluster) => (
                  <div
                    key={cluster.cluster_id}
                    className="p-4 rounded-xl border border-border bg-card shadow-xs space-y-2 hover:border-emerald-600/40 transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: cluster.color }}
                        />
                        <div>
                          <h4 className="text-xs font-bold text-foreground">
                            {cluster.phenotype_name}
                          </h4>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {cluster.cluster_name} • {cluster.count} Athletes ({cluster.percentage}%)
                          </span>
                        </div>
                      </div>

                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-muted border border-border">
                        Sil: {cluster.avg_silhouette}
                      </span>
                    </div>

                    {/* Dominant deviations */}
                    <div className="pt-2 border-t border-border/60 grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-[10px] uppercase font-semibold text-emerald-600 block mb-1">
                          Key Strengths (+SD)
                        </span>
                        {cluster.top_positive.length > 0 ? (
                          <div className="space-y-0.5 font-mono">
                            {cluster.top_positive.map((tp, i) => (
                              <div key={i} className="flex justify-between text-emerald-800 dark:text-emerald-300">
                                <span className="truncate">{tp.feature}</span>
                                <span>+{tp.z_score}σ</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-[10px]">Near squad baseline</span>
                        )}
                      </div>

                      <div>
                        <span className="text-[10px] uppercase font-semibold text-rose-600 block mb-1">
                          Key Deficits (-SD)
                        </span>
                        {cluster.top_negative.length > 0 ? (
                          <div className="space-y-0.5 font-mono">
                            {cluster.top_negative.map((tn, i) => (
                              <div key={i} className="flex justify-between text-rose-800 dark:text-rose-300">
                                <span className="truncate">{tn.feature}</span>
                                <span>{tn.z_score}σ</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-[10px]">Near squad baseline</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Diagnostic Panels: Scree Plot & Noise Benchmark */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Scree Plot & PCA Variance */}
            <div className="p-5 rounded-xl border border-border bg-card shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-foreground flex items-center space-x-1.5">
                  <BarChart2 className="w-4 h-4 text-emerald-600" />
                  <span>PCA Scree Plot (Explained Variance)</span>
                </h3>
                <span className="text-[11px] font-mono text-muted-foreground">
                  Top 3 PCs carry{" "}
                  {result.pca_scree.slice(0, 3).reduce((acc, c) => acc + c.variance_percent, 0).toFixed(1)}
                  %
                </span>
              </div>

              <div className="space-y-2 pt-2">
                {result.pca_scree.slice(0, 6).map((pc, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span>{pc.component}</span>
                      <span>
                        {pc.variance_percent}% (Cum: {pc.cumulative_percent}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full"
                        style={{ width: `${pc.variance_percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* PC Interpretations */}
              <div className="pt-3 border-t border-border space-y-1.5 text-[11px]">
                <span className="font-semibold text-foreground block">
                  Top Physical Loadings for Interpretation:
                </span>
                {Object.values(result.pc_loadings).map((pc) => (
                  <div key={pc.name} className="flex items-start justify-between font-mono text-muted-foreground">
                    <span className="font-bold text-foreground">{pc.name}:</span>
                    <span className="truncate max-w-[320px]">
                      {pc.top_features.map((f) => `${f.feature} (${f.loading > 0 ? "+" : ""}${f.loading})`).join(", ")}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Synthetic Noise Verification Card (Week 7 Core Hard Edge) */}
            <div className="p-5 rounded-xl border border-border bg-card shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-foreground flex items-center space-x-1.5">
                  <FileCheck2 className="w-4 h-4 text-emerald-600" />
                  <span>Synthetic Noise Benchmark (Week 7 Check)</span>
                </h3>
                <span className="text-[11px] font-mono text-muted-foreground">
                  k = {result.chosen_k}
                </span>
              </div>

              <div className="p-3 rounded-lg border border-border bg-muted/20 space-y-2 text-xs">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-muted-foreground">Real Squad Data Silhouette:</span>
                  <span className="font-bold text-emerald-600 text-sm">
                    {result.silhouette_score}
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono">
                  <span className="text-muted-foreground">Pure Gaussian Noise Silhouette:</span>
                  <span className="font-bold text-muted-foreground text-sm">
                    {result.noise_silhouette}
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono pt-1 border-t border-border">
                  <span className="font-medium text-foreground">Gain over Random Noise:</span>
                  <span
                    className={`font-bold ${
                      result.gain_over_noise > 0.1 ? "text-emerald-600" : "text-amber-600"
                    }`}
                  >
                    +{result.gain_over_noise}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-muted-foreground leading-relaxed">
                <strong>Pedagogical Insight:</strong> K-Means is a mathematical heuristic that always returns
                clusters even when applied to pure random noise without any biological structure. Comparing
                the real squad silhouette against noise proves whether these phenotypes represent genuine
                physiological archetypes or arbitrary geometry.
              </p>
            </div>
          </div>

          {/* Held-Out Validation Check (Rule 3) */}
          {result.held_out_breakdown && (
            <div className="p-5 rounded-xl border border-border bg-card shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground flex items-center space-x-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Held-Out Outcome Breakdown: &ldquo;{result.held_out_breakdown.column}&rdquo;</span>
                </h3>
                <span className="text-xs text-muted-foreground">
                  Variables the algorithm never saw during clustering
                </span>
              </div>

              {result.held_out_breakdown.type === "numeric" ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  {result.held_out_breakdown.clusters.map((c: any) => (
                    <div
                      key={c.cluster_id}
                      className="p-3 rounded-lg border border-border bg-muted/20 text-xs space-y-1 font-mono"
                    >
                      <span className="font-semibold text-foreground block">
                        {c.cluster_name}
                      </span>
                      <div className="text-sm font-bold text-emerald-600">
                        {c.mean} avg
                      </div>
                      <span className="text-[10px] text-muted-foreground block">
                        ±{c.std} SD (Squad Mean: {result.held_out_breakdown.squad_mean})
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  {result.held_out_breakdown.clusters.map((c: any) => (
                    <div
                      key={c.cluster_id}
                      className="p-3 rounded-lg border border-border bg-muted/20 text-xs space-y-1.5"
                    >
                      <span className="font-semibold text-foreground font-mono block">
                        {c.cluster_name}
                      </span>
                      <div className="space-y-1 text-[11px] font-mono">
                        {Object.entries(c.distribution).map(([cat, pct]) => (
                          <div key={cat} className="flex justify-between">
                            <span className="text-muted-foreground">{cat}:</span>
                            <span className="font-bold text-foreground">{String(pct)}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Full Athlete Roster Table */}
          <div className="p-5 rounded-xl border border-border bg-card shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Athlete Phenotype Roster ({filteredAthletes.length} Athletes)
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Cluster memberships, distance to cluster centroid, and boundary classification.
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search athlete ID..."
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    className="h-8 pl-8 pr-2 text-xs border border-border rounded bg-background font-mono w-44"
                  />
                </div>

                <select
                  value={filterCluster}
                  onChange={(e) =>
                    setFilterCluster(e.target.value === "all" ? "all" : parseInt(e.target.value, 10))
                  }
                  className="h-8 text-xs border border-border rounded px-2 bg-background font-mono"
                >
                  <option value="all">All Clusters</option>
                  {result.cluster_profiles.map((c) => (
                    <option key={c.cluster_id} value={c.cluster_id}>
                      {c.cluster_name} ({c.phenotype_name})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto border border-border rounded-lg max-h-72">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted text-muted-foreground text-[11px] font-mono uppercase sticky top-0">
                  <tr>
                    <th className="p-2.5">Athlete</th>
                    <th className="p-2.5">Assigned Phenotype</th>
                    <th className="p-2.5">PC1</th>
                    <th className="p-2.5">PC2</th>
                    <th className="p-2.5">Silhouette</th>
                    <th className="p-2.5">Centroid Dist</th>
                    <th className="p-2.5">Boundary Status</th>
                    {result.held_out_breakdown && <th className="p-2.5">{result.held_out_breakdown.column}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono">
                  {filteredAthletes.map((a, idx) => {
                    const prof = result.cluster_profiles.find((c) => c.cluster_id === a.cluster_id);
                    const isSelected = selectedAthlete?.athlete_id === a.athlete_id;

                    return (
                      <tr
                        key={idx}
                        onClick={() => setSelectedAthlete(a)}
                        className={`hover:bg-muted/50 cursor-pointer transition-colors ${
                          isSelected ? "bg-emerald-50/70 dark:bg-emerald-950/40 font-semibold" : ""
                        }`}
                      >
                        <td className="p-2.5 text-foreground">{a.athlete_id}</td>
                        <td className="p-2.5">
                          <span className="flex items-center space-x-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: prof?.color || "#10b981" }}
                            />
                            <span>{prof?.phenotype_name}</span>
                          </span>
                        </td>
                        <td className="p-2.5">{a.pc1}</td>
                        <td className="p-2.5">{a.pc2}</td>
                        <td className="p-2.5">{a.silhouette}</td>
                        <td className="p-2.5">{a.distance_to_centroid}</td>
                        <td className="p-2.5">
                          {a.is_borderline ? (
                            <span className="text-rose-600 font-semibold text-[10px] px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/30 border border-rose-500/20">
                              Borderline
                            </span>
                          ) : (
                            <span className="text-emerald-600 text-[10px]">Solid Member</span>
                          )}
                        </td>
                        {result.held_out_breakdown && (
                          <td className="p-2.5 text-muted-foreground">{a.held_out_value || "—"}</td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

