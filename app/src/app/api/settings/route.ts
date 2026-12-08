import { NextRequest, NextResponse, connection } from "next/server";
import { getDb, DbUser } from "@/lib/db";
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

    const user = db
      .prepare<[string], DbUser>(
        "SELECT id, email, display_name, font_family, theme FROM users WHERE id = ?"
      )
      .get(userId);

    return NextResponse.json({ user });
  } catch (err) {
    console.error("Get settings error:", err);
    return NextResponse.json({ error: "Failed to fetch settings." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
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
    const { display_name, font_family, theme, new_password } = body;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE users
      SET display_name = COALESCE(?, display_name),
          font_family = COALESCE(?, font_family),
          theme = COALESCE(?, theme),
          updated_at = ?
      WHERE id = ?
    `).run(
      display_name || null,
      font_family || null,
      theme || null,
      now,
      userId
    );

    if (new_password && new_password.trim().length >= 6) {
      const hash = crypto.createHash("sha256").update(new_password.trim()).digest("hex");
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, userId);
    }

    const updated = db
      .prepare<[string], DbUser>(
        "SELECT id, email, display_name, font_family, theme FROM users WHERE id = ?"
      )
      .get(userId);

    return NextResponse.json({ success: true, user: updated, message: "Settings updated successfully." });
  } catch (err) {
    console.error("Save settings error:", err);
    return NextResponse.json({ error: "Failed to save settings." }, { status: 500 });
  }
}
