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
      feature_columns,
      athlete_id_column,
      k_clusters,
      held_out_column,
    } = body;

    const file = db.prepare<[string], DbFile>("SELECT * FROM files WHERE id = ?").get(file_id);
    if (!file) {
      return NextResponse.json({ error: "Dataset file not found" }, { status: 404 });
    }

    const result = await callPythonBackend<any>("/api/analysis/clustering", {
      method: "POST",
      body: JSON.stringify({
        file_path: file.stored_path,
        feature_columns,
        athlete_id_column,
        k_clusters,
        held_out_column,
      }),
    });

    // Save run to analysis_runs table
    try {
      const runId = crypto.randomUUID();
      const summary = {
        chosen_k: result.chosen_k,
        silhouette_score: result.silhouette_score,
        noise_silhouette: result.noise_silhouette,
        gain_over_noise: result.gain_over_noise,
        athlete_count: result.athlete_count,
        cluster_names: result.cluster_profiles.map((c: any) => c.phenotype_name),
      };

      db.prepare(`
        INSERT INTO analysis_runs (id, user_id, file_id, question_type, target_column, athlete_col, algorithm, summary_json, guardrails_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      `).run(
        runId,
        userId,
        file_id,
        "eda", // or clustering
        held_out_column || "unsupervised",
        athlete_id_column || null,
        `kmeans_k${result.chosen_k}`,
        JSON.stringify(summary),
        JSON.stringify(result.guardrails)
      );
    } catch (saveErr) {
      console.warn("Could not log clustering run into analysis_runs:", saveErr);
    }

    return NextResponse.json(result);
  } catch (err: unknown) {
    console.error("Clustering API error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run athlete profiling." },
      { status: 500 }
    );
  }
}

