import { NextRequest, NextResponse, connection } from "next/server";
import { getDb, DbUser } from "@/lib/db";

export async function GET(req: NextRequest) {
  await connection();
  try {
    const token = req.cookies.get("session_token")?.value;
    const db = getDb();

    let user: DbUser | undefined;

    if (token) {
      const session = db
        .prepare<[string], { user_id: string; expires_at: string }>(
          "SELECT user_id, expires_at FROM sessions WHERE id = ? AND datetime(expires_at) > datetime('now')"
        )
        .get(token);

      if (session) {
        user = db
          .prepare<[string], DbUser>("SELECT * FROM users WHERE id = ?")
          .get(session.user_id);
      }
    }

    if (!user) {
      return NextResponse.json({ user: null });
    }

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        display_name: user.display_name,
        font_family: user.font_family || "inter",
        theme: user.theme || "system",
      },
    });
  } catch (err) {
    console.error("Auth check error:", err);
    return NextResponse.json({ user: null });
  }
}
