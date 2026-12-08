const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const dbDir = path.join(__dirname, "..", "data");
fs.mkdirSync(dbDir, { recursive: true });
fs.mkdirSync(path.join(dbDir, "uploads"), { recursive: true });

const dbPath = path.join(dbDir, "app.db");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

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

const now = new Date().toISOString();

// Seed Coach user (coach@club.com / password123)
const coachId = "coach-default-id";
const passHash = crypto.createHash("sha256").update("password123").digest("hex");
const adminPassHash = crypto.createHash("sha256").update("admin123").digest("hex");

db.prepare(`
  INSERT OR REPLACE INTO users (id, email, password_hash, display_name, font_family, theme, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`).run(coachId, "coach@club.com", passHash, "Coach Can Aydin", "inter", "system", now, now);

// Also seed admin (admin@club.com / admin123)
db.prepare(`
  INSERT OR REPLACE INTO users (id, email, password_hash, display_name, font_family, theme, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`).run("admin-id", "admin@club.com", adminPassHash, "Director Alex Miller", "inter", "system", now, now);

console.log("Seeded users: coach@club.com (password123), admin@club.com (admin123)");

// Seed files
const file1Path = path.join(dbDir, "uploads", "wellness_gps_w1.csv");
if (fs.existsSync(file1Path)) {
  const stat = fs.statSync(file1Path);
  db.prepare(`
    INSERT OR REPLACE INTO files (id, user_id, original_name, stored_path, size_bytes, row_count, column_count, uploaded_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run("file-wellness-gps", coachId, "wellness_gps_w1.csv", path.resolve(file1Path), stat.size, 600, 10, now, now);
  console.log("Seeded file: wellness_gps_w1.csv");
}

const file2Path = path.join(dbDir, "uploads", "physical_assessments.xlsx");
if (fs.existsSync(file2Path)) {
  const stat = fs.statSync(file2Path);
  db.prepare(`
    INSERT OR REPLACE INTO files (id, user_id, original_name, stored_path, size_bytes, row_count, column_count, uploaded_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run("file-physical-assess", coachId, "physical_assessments.xlsx", path.resolve(file2Path), stat.size, 24, 6, now, now);
  console.log("Seeded file: physical_assessments.xlsx");
}

