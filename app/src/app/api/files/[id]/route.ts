import { NextRequest, NextResponse, connection } from "next/server";
import { getDb, DbFile } from "@/lib/db";
import fs from "fs";

export async function GET(
  _req: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  await connection();
  try {
    const { id } = await props.params;
    const db = getDb();

    const file = db
      .prepare<[string], DbFile>("SELECT * FROM files WHERE id = ?")
      .get(id);

    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    return NextResponse.json({ file });
  } catch (error) {
    console.error("Error fetching file:", error);
    return NextResponse.json(
      { error: "Failed to retrieve file details" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await props.params;
    const db = getDb();

    const file = db
      .prepare<[string], DbFile>("SELECT * FROM files WHERE id = ?")
      .get(id);

    if (file) {
      if (fs.existsSync(file.stored_path)) {
        try {
          fs.unlinkSync(file.stored_path);
        } catch (e) {
          console.warn("Could not remove file from disk:", e);
        }
      }
      db.prepare("DELETE FROM files WHERE id = ?").run(id);
    }

    return NextResponse.json({ success: true, message: "File successfully deleted." });
  } catch (error) {
    console.error("Error deleting file:", error);
    return NextResponse.json(
      { error: "Error occurred while deleting file." },
      { status: 500 }
    );
  }
}
