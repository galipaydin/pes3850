import { NextRequest, NextResponse } from "next/server";
import { getDb, DbFile } from "@/lib/db";
import { callPythonBackend } from "@/lib/python-client";

export async function POST(
  req: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await props.params;
    const db = getDb();
    const file = db.prepare<[string], DbFile>("SELECT * FROM files WHERE id = ?").get(id);

    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const body = await req.json();
    const { offset = 0, limit = 50, sort_column, sort_direction = "asc" } = body;

    const data = await callPythonBackend("/api/files/slice", {
      method: "POST",
      body: JSON.stringify({
        file_path: file.stored_path,
        offset,
        limit,
        sort_column,
        sort_direction,
      }),
    });

    return NextResponse.json(data);
  } catch (err) {
    console.error("Slice error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load rows." },
      { status: 500 }
    );
  }
}

