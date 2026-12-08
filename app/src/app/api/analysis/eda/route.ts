import { NextRequest, NextResponse } from "next/server";
import { getDb, DbFile } from "@/lib/db";
import { callPythonBackend } from "@/lib/python-client";

export async function POST(req: NextRequest) {
  try {
    const { file_id } = await req.json();
    if (!file_id) {
      return NextResponse.json({ error: "file_id is required" }, { status: 400 });
    }

    const db = getDb();
    const file = db.prepare<[string], DbFile>("SELECT * FROM files WHERE id = ?").get(file_id);

    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const result = await callPythonBackend("/api/analysis/eda", {
      method: "POST",
      body: JSON.stringify({ file_path: file.stored_path }),
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("EDA error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to compute exploratory data analysis." },
      { status: 500 }
    );
  }
}

