import { NextRequest, NextResponse } from "next/server";
import { getDb, DbFile } from "@/lib/db";
import { callPythonBackend } from "@/lib/python-client";

export async function POST(req: NextRequest) {
  try {
    const { file_id, target_column, feature_columns } = await req.json();
    const db = getDb();
    const file = db.prepare<[string], DbFile>("SELECT * FROM files WHERE id = ?").get(file_id);

    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const result = await callPythonBackend("/api/analysis/suggest", {
      method: "POST",
      body: JSON.stringify({
        file_path: file.stored_path,
        target_column,
        feature_columns,
      }),
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("Suggest error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to obtain recommendation." },
      { status: 500 }
    );
  }
}

