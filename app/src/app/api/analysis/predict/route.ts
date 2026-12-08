import { NextRequest, NextResponse } from "next/server";
import { getDb, DbFile } from "@/lib/db";
import { callPythonBackend } from "@/lib/python-client";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get("session_token")?.value;
    const db = getDb();

    let userId = "coach-default-id";
    if (token) {
      const session = db
        .prepare<[string], { user_id: string }>("SELECT user_id FROM sessions WHERE id = ?")
        .get(token);
      if (session) userId = session.user_id;
    }

    const body = await req.json();
    const {
      file_id,
      target_column,
      athlete_id_column,
      algorithm,
      feature_columns,
      test_split_ratio,
      balance_classes,
      target_threshold,
      target_threshold_type,
    } = body;

    const file = db.prepare<[string], DbFile>("SELECT * FROM files WHERE id = ?").get(file_id);
    if (!file) {
      return NextResponse.json({ error: "Dataset file not found" }, { status: 404 });
    }

    const result = await callPythonBackend<{
      algorithm_used: string;
      target_column: string;
      athlete_id_column: string | null;
      evaluation: Record<string, unknown>;
      guardrails: Array<Record<string, unknown>>;
      predictions: Array<Record<string, unknown>>;
    }>("/api/analysis/predict", {
      method: "POST",
      body: JSON.stringify({
        file_path: file.stored_path,
        target_column,
        athlete_id_column,
        algorithm,
        feature_columns,
        test_split_ratio,
        balance_classes,
        target_threshold,
        target_threshold_type,
      }),
    });

    // Save to analysis_runs table
    const runId = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO analysis_runs (id, user_id, file_id, question_type, target_column, athlete_col, algorithm, summary_json, guardrails_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      runId,
      userId,
      file_id,
      "predict_risk",
      target_column,
      athlete_id_column || null,
      algorithm || "leaderboard",
      JSON.stringify(result.evaluation),
      JSON.stringify(result.guardrails),
      now
    );

    return NextResponse.json({
      ...result,
      run_id: runId,
    });
  } catch (err) {
    console.error("Predict error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run predictive risk model." },
      { status: 500 }
    );
  }
}

