import { NextRequest, NextResponse, connection } from "next/server";
import { getDb, DbFile } from "@/lib/db";
import { callPythonBackend } from "@/lib/python-client";
import path from "path";
import fs from "fs";
import crypto from "crypto";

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

    const files = db
      .prepare<[string], DbFile>(
        "SELECT * FROM files WHERE user_id = ? ORDER BY datetime(uploaded_at) DESC"
      )
      .all(userId);

    return NextResponse.json({ files });
  } catch (error) {
    console.error("Failed to fetch files:", error);
    return NextResponse.json(
      { error: "Failed to fetch files from database." },
      { status: 500 }
    );
  }
}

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

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "Please select a file." }, { status: 400 });
    }

    const filename = file.name;
    const ext = path.extname(filename).toLowerCase();
    if (![".csv", ".xlsx", ".xls"].includes(ext)) {
      return NextResponse.json(
        { error: "Unsupported file format. Only CSV and Excel (.xlsx, .xls) files are accepted." },
        { status: 400 }
      );
    }

    if (file.size > 50 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File size exceeds 50MB limit." },
        { status: 400 }
      );
    }

    const fileId = crypto.randomUUID();
    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storedFilename = `${fileId}_${safeName}`;
    const uploadDir = path.join(process.cwd(), "data", "uploads");
    fs.mkdirSync(uploadDir, { recursive: true });
    const storedPath = path.join(uploadDir, storedFilename);

    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(storedPath, buffer);

    // Call Python backend to inspect row and column counts
    let rowCount = 0;
    let colCount = 0;
    try {
      const inspected = await callPythonBackend<{ row_count: number; column_count: number; columns: string[] }>(
        "/api/files/inspect",
        {
          method: "POST",
          body: JSON.stringify({ file_path: storedPath }),
        }
      );
      rowCount = inspected.row_count;
      colCount = inspected.column_count;
    } catch (inspectErr) {
      console.warn("Could not inspect via Python engine, using basic fallback:", inspectErr);
      rowCount = 1;
      colCount = 1;
    }

    if (rowCount > 50000) {
      fs.unlinkSync(storedPath);
      return NextResponse.json(
        { error: `Dataset row count exceeds 50,000 limit (Current: ${rowCount}).` },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO files (id, user_id, original_name, stored_path, size_bytes, row_count, column_count, uploaded_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(fileId, userId, filename, storedPath, file.size, rowCount, colCount, now, now);

    const created = db.prepare<[string], DbFile>("SELECT * FROM files WHERE id = ?").get(fileId);

    return NextResponse.json({
      success: true,
      file: created,
      message: "Dataset successfully uploaded and registered."
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to upload file." },
      { status: 500 }
    );
  }
}
