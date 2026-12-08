import { NextRequest, NextResponse } from "next/server";
import { getDb, DbFile } from "@/lib/db";

const PYTHON_BACKEND_URL = process.env.PYTHON_BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(req: NextRequest) {
  try {
    const { file_id, predictions } = await req.json();
    const db = getDb();
    const file = db.prepare<[string], DbFile>("SELECT * FROM files WHERE id = ?").get(file_id);

    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const pyRes = await fetch(`${PYTHON_BACKEND_URL}/api/export/csv`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        file_path: file.stored_path,
        predictions,
      }),
    });

    if (!pyRes.ok) {
      throw new Error(`Python engine error: ${pyRes.statusText}`);
    }

    const csvBuffer = await pyRes.arrayBuffer();

    return new Response(csvBuffer, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="predictions_${file.original_name}"`,
      },
    });
  } catch (err) {
    console.error("CSV export error:", err);
    return NextResponse.json({ error: "Failed to create enriched CSV export." }, { status: 500 });
  }
}

