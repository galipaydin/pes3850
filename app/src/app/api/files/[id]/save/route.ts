import { NextRequest, NextResponse } from "next/server";
import { getDb, DbFile } from "@/lib/db";
import { callPythonBackend } from "@/lib/python-client";
import fs from "fs";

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
    const { rename_columns, drop_row_indices, cell_updates } = body;

    const result = await callPythonBackend<{
      success: boolean;
      new_row_count: number;
      new_column_count: number;
      updated_at: string;
    }>("/api/files/save", {
      method: "POST",
      body: JSON.stringify({
        file_path: file.stored_path,
        rename_columns,
        drop_row_indices,
        cell_updates,
      }),
    });

    // Update SQLite file metadata
    let newSize = file.size_bytes;
    try {
      newSize = fs.statSync(file.stored_path).size;
    } catch {}

    db.prepare(`
      UPDATE files
      SET row_count = ?, column_count = ?, size_bytes = ?, updated_at = ?
      WHERE id = ?
    `).run(result.new_row_count, result.new_column_count, newSize, result.updated_at, id);

    return NextResponse.json(result);
  } catch (err) {
    console.error("Save error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save changes." },
      { status: 500 }
    );
  }
}

