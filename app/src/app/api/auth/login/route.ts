import { NextRequest, NextResponse } from "next/server";
import { getDb, DbUser } from "@/lib/db";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const { email, username, password } = await req.json();
    const identifier = (email || username || "").trim().toLowerCase();

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const hash = crypto.createHash("sha256").update(password).digest("hex");
    const db = getDb();

    const user = db
      .prepare<[string, string, string], DbUser>(
        "SELECT * FROM users WHERE (lower(email) = ? OR lower(id) = ?) AND password_hash = ?"
      )
      .get(identifier, identifier, hash);

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Create session
    const sessionId = crypto.randomUUID();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

    db.prepare(`
      INSERT INTO sessions (id, user_id, created_at, expires_at)
      VALUES (?, ?, ?, ?)
    `).run(sessionId, user.id, now.toISOString(), expiresAt.toISOString());

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        display_name: user.display_name,
        font_family: user.font_family,
        theme: user.theme,
      },
    });

    response.cookies.set("session_token", sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });

    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "An internal server error occurred during sign in." },
      { status: 500 }
    );
  }
}
