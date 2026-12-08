import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get("session_token")?.value;
    if (token) {
      const db = getDb();
      db.prepare("DELETE FROM sessions WHERE id = ?").run(token);
    }

    const response = NextResponse.json({ success: true, message: "Signed out successfully." });
    response.cookies.delete("session_token");
    return response;
  } catch (err) {
    console.error("Logout error:", err);
    return NextResponse.json({ error: "An error occurred while signing out." }, { status: 500 });
  }
}

