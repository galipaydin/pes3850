import { NextRequest, NextResponse } from "next/server";
import { getDb, DbFile } from "@/lib/db";
import path from "path";
import fs from "fs";
import crypto from "crypto";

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

    const uploadsDir = path.join(process.cwd(), "data", "uploads");
    fs.mkdirSync(uploadsDir, { recursive: true });

    // Seed 1: wellness_gps_w1.csv
    const seed1Csv = path.join(uploadsDir, "wellness_gps_w1.csv");
    if (!fs.existsSync(seed1Csv)) {
      // create synthetic wellness dataset
      let content = "athlete_id,session_date,rpe,duration_min,srpe,sleep_quality,muscle_soreness,readiness_score,gps_total_dist_m,gps_sprint_dist_m,acute_chronic_ratio,strain_risk\n";
      for (let a = 1; a <= 20; a++) {
        const aId = `ATH_${String(a).padStart(3, "0")}`;
        for (let d = 1; d <= 30; d++) {
          const date = `2026-03-${String(d).padStart(2, "0")}`;
          const rpe = Math.floor(Math.random() * 6) + 4;
          const duration = 60 + Math.floor(Math.random() * 45);
          const srpe = rpe * duration;
          const sleep = Math.floor(Math.random() * 5) + 5;
          const soreness = Math.floor(Math.random() * 6) + 2;
          const readiness = Math.floor(Math.random() * 40) + 60;
          const totalDist = 4500 + Math.floor(Math.random() * 3500);
          const sprintDist = Math.floor(Math.random() * 400) + 100;
          const acwr = Number((0.85 + Math.random() * 0.75).toFixed(2));
          const strain = (acwr > 1.35 && soreness > 6 && readiness < 65) || (Math.random() < 0.08) ? 1 : 0;
          content += `${aId},${date},${rpe},${duration},${srpe},${sleep},${soreness},${readiness},${totalDist},${sprintDist},${acwr},${strain}\n`;
        }
      }
      fs.writeFileSync(seed1Csv, content, "utf-8");
    }

    const stat1 = fs.statSync(seed1Csv);
    const existing1 = db.prepare<[string, string], DbFile>("SELECT * FROM files WHERE user_id = ? AND original_name = ?").get(userId, "wellness_gps_w1.csv");
    const now = new Date().toISOString();

    if (!existing1) {
      db.prepare(`
        INSERT INTO files (id, user_id, original_name, stored_path, size_bytes, row_count, column_count, uploaded_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        userId,
        "wellness_gps_w1.csv",
        seed1Csv,
        stat1.size,
        600,
        12,
        now,
        now
      );
    }

    const files = db
      .prepare<[string], DbFile>(
        "SELECT * FROM files WHERE user_id = ? ORDER BY datetime(uploaded_at) DESC"
      )
      .all(userId);

    return NextResponse.json({
      success: true,
      files,
      message: "Sample datasets successfully generated and registered.",
    });
  } catch (error) {
    console.error("Seed error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load sample data." },
      { status: 500 }
    );
  }
}
