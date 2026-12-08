import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import crypto from "crypto";

export interface DbUser {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  font_family: string;
  theme: string;
  created_at: string;
  updated_at: string;
}

export interface DbFile {
  id: string;
  user_id: string;
  original_name: string;
  stored_path: string;
  size_bytes: number;
  row_count: number;
  column_count: number;
  uploaded_at: string;
  updated_at: string;
}

export interface DbAnalysisRun {
  id: string;
  user_id: string;
  file_id: string;
  question_type: "eda" | "predict_risk";
  target_column: string | null;
  athlete_col: string | null;
  algorithm: string | null;
  summary_json: string;
  guardrails_json: string;
  created_at: string;
}

// Ensure data directory exists
const dbDir = path.join(process.cwd(), "data");
const dbPath = path.join(dbDir, "app.db");

// Single connection per process, reused across hot reloads in development.
declare global {
  var __dbInstance: Database.Database | undefined;
}

export function getDb(): Database.Database {
  if (!globalThis.__dbInstance) {
    fs.mkdirSync(dbDir, { recursive: true });
    fs.mkdirSync(path.join(dbDir, "uploads"), { recursive: true });
    const db = new Database(dbPath);
    db.pragma("busy_timeout = 5000");
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initTables(db);
    globalThis.__dbInstance = db;
  }
  return globalThis.__dbInstance;
}

function initTables(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      font_family TEXT DEFAULT 'inter',
      theme TEXT DEFAULT 'system',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_path TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      row_count INTEGER NOT NULL,
      column_count INTEGER NOT NULL,
      uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_files_user_id ON files(user_id);

    CREATE TABLE IF NOT EXISTS analysis_runs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      file_id TEXT NOT NULL,
      question_type TEXT NOT NULL,
      target_column TEXT,
      athlete_col TEXT,
      algorithm TEXT,
      summary_json TEXT NOT NULL,
      guardrails_json TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_analysis_runs_file_id ON analysis_runs(file_id);
    CREATE INDEX IF NOT EXISTS idx_analysis_runs_user_id ON analysis_runs(user_id);
  `);

  // Seed default admin / coach user if none exists (from docs/PLAN.md Task 2: coach@club.com / password123)
  const userCount = db.prepare<[], { count: number }>("SELECT COUNT(*) as count FROM users").get();
  if (!userCount || userCount.count === 0) {
    const coachId = "coach-default-id";
    const now = new Date().toISOString();
    const hash = crypto.createHash("sha256").update("password123").digest("hex");

    db.prepare(`
      INSERT INTO users (id, email, password_hash, display_name, font_family, theme, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      coachId,
      "coach@club.com",
      hash,
      "Can Aydın (Head Coach)",
      "inter",
      "system",
      now,
      now
    );
  }
}
