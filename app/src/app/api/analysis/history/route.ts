import { NextRequest, NextResponse, connection } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  await connection();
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

    const runs = db
      .prepare<[string], {
        id: string;
        file_id: string;
        filename: string;
        question_type: string;
        target_column: string;
        athlete_col: string;
        algorithm: string;
        summary_json: string;
        guardrails_json: string;
        created_at: string;
      }>(`
        SELECT ar.*, f.original_name as filename
        FROM analysis_runs ar
        JOIN files f ON f.id = ar.file_id
        WHERE ar.user_id = ?
        ORDER BY datetime(ar.created_at) DESC
        LIMIT 20
      `)
      .all(userId);

    const formatted = runs.map((r) => ({
      id: r.id,
      file_id: r.file_id,
      filename: r.filename,
      question_type: r.question_type,
      target_column: r.target_column,
      athlete_col: r.athlete_col,
      algorithm: r.algorithm,
      summary: JSON.parse(r.summary_json),
      guardrails: JSON.parse(r.guardrails_json),
      created_at: r.created_at,
    }));

    return NextResponse.json({ runs: formatted });
  } catch (err) {
    console.error("History error:", err);
    return NextResponse.json({ error: "Failed to load analysis history" }, { status: 500 });
  }
}

