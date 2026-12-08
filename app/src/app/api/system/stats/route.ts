import { NextResponse, connection } from "next/server";
import { getDb } from "@/lib/db";
import fs from "fs";
import path from "path";

export async function GET() {
  await connection();
  try {
    const db = getDb();

    const fileCount = db.prepare<[], { count: number }>("SELECT COUNT(*) as count FROM files").get()?.count || 0;
    const rowSum = db.prepare<[], { total: number }>("SELECT COALESCE(SUM(row_count), 0) as total FROM files").get()?.total || 0;

    const dbPath = path.join(process.cwd(), "data", "app.db");
    let dbSizeBytes = 0;
    try {
      const stat = fs.statSync(dbPath);
      dbSizeBytes = stat.size;
    } catch {
      // file might not exist yet
    }

    const recentFiles = db.prepare<[], { id: string; original_name: string; size_bytes: number; row_count: number; column_count: number; uploaded_at: string }>(
      "SELECT id, original_name, size_bytes, row_count, column_count, uploaded_at FROM files ORDER BY datetime(uploaded_at) DESC LIMIT 5"
    ).all();

    return NextResponse.json({
      fileCount,
      rowSum,
      dbSizeBytes,
      dbPath: "data/app.db",
      recentFiles,
    });
  } catch (err) {
    console.error("Stats error:", err);
    return NextResponse.json({ error: "Failed to load system statistics" }, { status: 500 });
  }
}
