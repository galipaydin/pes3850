"use client";

import React, { useState } from "react";
import {
  Layers,
  Hash,
  HelpCircle,
  Flame,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export interface ColumnStat {
  name: string;
  inferred_type: "numerical" | "categorical" | "datetime";
  unique_count: number;
  missing_count: number;
  missing_percentage: number;
  stats?: {
    mean: number;
    std: number;
    min: number;
    p25: number;
    median: number;
    p75: number;
    max: number;
    outlier_count_iqr: number;
    histogram: Array<{ bin_start: number; bin_end: number; count: number }>;
  };
}

export interface EdaResult {
  dataset_summary: {
    total_rows: number;
    total_columns: number;
    missing_cells_percentage: number;
  };
  columns: ColumnStat[];
  correlations: {
    columns: string[];
    matrix: number[][];
    high_correlations: Array<{ col1: string; col2: string; r: number }>;
  };
}

interface EdaViewProps {
  data: EdaResult;
}

export function EdaView({ data }: EdaViewProps) {
  const [selectedColName, setSelectedColName] = useState<string>(
    data.columns.find((c) => c.inferred_type === "numerical")?.name || data.columns[0]?.name || ""
  );

  const selectedCol = data.columns.find((c) => c.name === selectedColName);

  return (
    <div className="space-y-6">
      {/* 1. Dataset Health Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Rows</CardTitle>
            <Layers className="w-4 h-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              {new Intl.NumberFormat().format(data.dataset_summary.total_rows)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">Athlete records inspected</p>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Columns</CardTitle>
            <Hash className="w-4 h-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              {data.dataset_summary.total_columns}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">Metrics, tests & targets</p>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">Missing Cell Ratio</CardTitle>
            <HelpCircle className="w-4 h-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold font-mono ${data.dataset_summary.missing_cells_percentage > 5 ? "text-amber-600" : "text-emerald-600"}`}>
              %{data.dataset_summary.missing_cells_percentage}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">Empty or null cells percentage</p>
          </CardContent>
        </Card>
      </div>

      {/* 2. Column Audit & Type Inferences Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-3">
          <h3 className="text-sm font-semibold text-foreground flex items-center justify-between">
            <span>Column Directory & Types</span>
            <span className="text-[11px] text-muted-foreground font-normal">Click to inspect</span>
          </h3>

          <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-1">
            {data.columns.map((col) => {
              const isSelected = col.name === selectedColName;
              return (
                <div
                  key={col.name}
                  onClick={() => setSelectedColName(col.name)}
                  className={`p-2.5 rounded-lg border text-xs cursor-pointer transition-all flex items-center justify-between ${
                    isSelected
                      ? "border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30 font-semibold text-emerald-900 dark:text-emerald-200"
                      : "border-border bg-card hover:bg-muted/50 text-foreground"
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate">{col.name}</p>
                    <span className="text-[10px] text-muted-foreground font-normal">
                      {col.unique_count} unique values
                    </span>
                  </div>

                  <div className="flex items-center space-x-1 shrink-0">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] uppercase font-mono ${
                        col.inferred_type === "numerical"
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                          : col.inferred_type === "datetime"
                          ? "bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300"
                          : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                      }`}
                    >
                      {col.inferred_type}
                    </span>

                    {col.missing_count > 0 && (
                      <span className="text-[10px] text-amber-600 px-1 font-mono">
                        {col.missing_percentage}% missing
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Selected Column Detail: Descriptive Stats & Distribution */}
        <div className="lg:col-span-2 space-y-4">
          {selectedCol ? (
            <Card className="border-border">
              <CardHeader className="pb-3 border-b border-border">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm font-bold flex items-center space-x-2">
                      <span>{selectedCol.name}</span>
                      <span className="text-xs font-normal text-muted-foreground uppercase font-mono bg-muted px-2 py-0.5 rounded">
                        {selectedCol.inferred_type}
                      </span>
                    </CardTitle>
                    <CardDescription className="text-xs mt-0.5">
                      {selectedCol.unique_count} unique values • {selectedCol.missing_count} missing cells ({selectedCol.missing_percentage}%)
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-5">
                {selectedCol.stats ? (
                  <>
                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                        <span className="text-muted-foreground text-[10px]">Mean</span>
                        <p className="text-base font-bold font-mono text-foreground mt-0.5">
                          {selectedCol.stats.mean}
                        </p>
                      </div>
                      <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                        <span className="text-muted-foreground text-[10px]">Median (Q2)</span>
                        <p className="text-base font-bold font-mono text-foreground mt-0.5">
                          {selectedCol.stats.median}
                        </p>
                      </div>
                      <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                        <span className="text-muted-foreground text-[10px]">Std Dev</span>
                        <p className="text-base font-bold font-mono text-foreground mt-0.5">
                          {selectedCol.stats.std}
                        </p>
                      </div>
                      <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                        <span className="text-muted-foreground text-[10px]">IQR Outliers</span>
                        <p className="text-base font-bold font-mono text-amber-600 mt-0.5 flex items-center">
                          {selectedCol.stats.outlier_count_iqr}
                          {selectedCol.stats.outlier_count_iqr > 0 && (
                            <AlertTriangle className="w-3.5 h-3.5 ml-1 text-amber-500" />
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center text-xs border border-border rounded-lg p-2 bg-card">
                      <div>
                        <span className="text-[10px] text-muted-foreground">Min</span>
                        <p className="font-mono font-semibold">{selectedCol.stats.min}</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground">Q1 (25%)</span>
                        <p className="font-mono font-semibold">{selectedCol.stats.p25}</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground">Q3 (75%)</span>
                        <p className="font-mono font-semibold">{selectedCol.stats.p75}</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground">Max</span>
                        <p className="font-mono font-semibold">{selectedCol.stats.max}</p>
                      </div>
                    </div>

                    {/* Distribution Histogram Bars */}
                    {selectedCol.stats.histogram && selectedCol.stats.histogram.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <h4 className="text-xs font-semibold text-muted-foreground">
                          Distribution Histogram
                        </h4>
                        <div className="h-32 flex items-end space-x-1.5 pt-4 pb-2 border-b border-border">
                          {(() => {
                            const maxCount = Math.max(...selectedCol.stats.histogram.map((b) => b.count), 1);
                            return selectedCol.stats.histogram.map((bin, i) => {
                              const heightPct = Math.max((bin.count / maxCount) * 100, 4);
                              return (
                                <div
                                  key={i}
                                  className="flex-1 flex flex-col items-center justify-end h-full group relative"
                                >
                                  <div
                                    style={{ height: `${heightPct}%` }}
                                    className="w-full bg-emerald-600/70 hover:bg-emerald-600 rounded-t transition-all cursor-pointer"
                                  />
                                  <span className="text-[9px] text-muted-foreground font-mono truncate w-full text-center mt-1">
                                    {bin.bin_start}
                                  </span>
                                  {/* Tooltip */}
                                  <div className="absolute -top-7 hidden group-hover:flex px-1.5 py-0.5 bg-black text-white text-[10px] rounded font-mono z-10 whitespace-nowrap">
                                    {bin.count} records ({bin.bin_start} - {bin.bin_end})
                                  </div>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-12 text-center text-xs text-muted-foreground">
                    Descriptive numerical statistics are not applicable to categorical or ID fields.
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      {/* 4. Interactive Correlation Matrix Heatmap */}
      {data.correlations.columns.length >= 2 && (
        <Card className="border-border">
          <CardHeader className="pb-3 border-b border-border">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center space-x-2">
                  <Flame className="w-4 h-4 text-amber-500" />
                  <span>Correlation Matrix (Pearson r)</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Pairwise linear associations across numerical features. Pairs with |r| ≥ 0.70 are highlighted.
                </CardDescription>
              </div>

              {data.correlations.high_correlations.length > 0 && (
                <span className="text-xs bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 px-2.5 py-1 rounded-full font-medium">
                  {data.correlations.high_correlations.length} High Associations (|r| ≥ 0.70)
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="pt-4 overflow-x-auto">
            <table className="text-xs border-collapse">
              <thead>
                <tr>
                  <th className="p-2 text-left font-mono text-muted-foreground border-b border-border"></th>
                  {data.correlations.columns.map((col) => (
                    <th
                      key={col}
                      className="p-2 text-center font-mono font-semibold text-foreground border-b border-border truncate max-w-[100px]"
                      title={col}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.correlations.matrix.map((row, rIdx) => {
                  const rowColName = data.correlations.columns[rIdx];
                  return (
                    <tr key={rowColName}>
                      <td className="p-2 font-mono font-semibold text-foreground border-r border-border truncate max-w-[130px]">
                        {rowColName}
                      </td>
                      {row.map((val, cIdx) => {
                        const isSelf = rIdx === cIdx;

                        let bgClass = "bg-card";
                        let textClass = "text-muted-foreground";

                        if (isSelf) {
                          bgClass = "bg-muted font-bold";
                          textClass = "text-foreground";
                        } else if (val > 0) {
                          if (val >= 0.7) {
                            bgClass = "bg-emerald-500 text-white font-bold";
                            textClass = "text-white";
                          } else if (val >= 0.4) {
                            bgClass = "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200 font-medium";
                          }
                        } else if (val < 0) {
                          if (val <= -0.7) {
                            bgClass = "bg-rose-500 text-white font-bold";
                            textClass = "text-white";
                          } else if (val <= -0.4) {
                            bgClass = "bg-rose-100 text-rose-900 dark:bg-rose-950/70 dark:text-rose-200 font-medium";
                          }
                        }

                        return (
                          <td
                            key={cIdx}
                            className={`p-2 text-center font-mono border border-border/50 transition-colors ${bgClass} ${textClass}`}
                            title={`${rowColName} vs ${data.correlations.columns[cIdx]}: r = ${val}`}
                          >
                            {val.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
