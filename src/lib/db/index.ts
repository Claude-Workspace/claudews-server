import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';
import path from 'path';
import fs from 'fs';
import { config } from 'dotenv';

// Load .env from user's CWD (not packageRoot) for direct script usage
const userCwd = process.env.CLAUDE_WS_USER_CWD || process.cwd();
config({ path: path.join(userCwd, '.env') });

// Database file path - use DATA_DIR from env if configured, otherwise user's CWD
const DB_DIR = process.env.DATA_DIR || path.join(userCwd, 'data');
const DB_PATH = path.join(DB_DIR, 'claude-ws.db');

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Ensure data/tmp directory exists for formatted output files
const tmpDir = path.join(dataDir, 'tmp');
if (!fs.existsSync(tmpDir)) {
  fs.mkdirSync(tmpDir, { recursive: true });
}

// Create SQLite connection
const sqlite = new Database(DB_PATH);

// Enable WAL mode for better concurrency
sqlite.pragma('journal_mode = WAL');

// Enable foreign key constraints (required for CASCADE deletes to work)
sqlite.pragma('foreign_keys = ON');

// Create Drizzle ORM instance
export const db = drizzle(sqlite, { schema });

// Initialize database tables
export function initDb() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      path TEXT NOT NULL UNIQUE,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo', 'in_progress', 'in_review', 'done', 'cancelled')),
      position INTEGER NOT NULL,
      chat_init INTEGER NOT NULL DEFAULT 0,
      rewind_session_id TEXT,
      rewind_message_uuid TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id, status, position);

    CREATE TABLE IF NOT EXISTS attempts (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      prompt TEXT NOT NULL,
      display_prompt TEXT,
      status TEXT NOT NULL DEFAULT 'running' CHECK(status IN ('running', 'completed', 'failed', 'cancelled')),
      session_id TEXT,
      branch TEXT,
      diff_additions INTEGER NOT NULL DEFAULT 0,
      diff_deletions INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
      completed_at INTEGER
    );

    CREATE INDEX IF NOT EXISTS idx_attempts_task ON attempts(task_id, created_at);

    CREATE TABLE IF NOT EXISTS attempt_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attempt_id TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('stdout', 'stderr', 'json')),
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE INDEX IF NOT EXISTS idx_logs_attempt ON attempt_logs(attempt_id, created_at);

    CREATE TABLE IF NOT EXISTS checkpoints (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      attempt_id TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
      session_id TEXT NOT NULL,
      message_count INTEGER NOT NULL,
      summary TEXT,
      git_commit_hash TEXT,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE INDEX IF NOT EXISTS idx_checkpoints_task ON checkpoints(task_id, created_at);

    CREATE TABLE IF NOT EXISTS attempt_files (
      id TEXT PRIMARY KEY,
      attempt_id TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );

    CREATE INDEX IF NOT EXISTS idx_attempt_files_attempt ON attempt_files(attempt_id);
  `);

  // Migration: Add session_id column if it doesn't exist (for existing databases)
  try {
    sqlite.exec(`ALTER TABLE attempts ADD COLUMN session_id TEXT`);
  } catch {
    // Column already exists, ignore error
  }

  // Migration: Add display_prompt column for showing original user input
  try {
    sqlite.exec(`ALTER TABLE attempts ADD COLUMN display_prompt TEXT`);
  } catch {
    // Column already exists, ignore error
  }

  // Migration: Add chat_init column to tasks for tracking if chat has been initialized
  try {
    sqlite.exec(`ALTER TABLE tasks ADD COLUMN chat_init INTEGER NOT NULL DEFAULT 0`);
  } catch {
    // Column already exists, ignore error
  }

  // Migration: Add git_commit_hash column to checkpoints for file rewind
  try {
    sqlite.exec(`ALTER TABLE checkpoints ADD COLUMN git_commit_hash TEXT`);
  } catch {
    // Column already exists, ignore error
  }

  // Migration: Add rewind columns to tasks for conversation context rewind
  try {
    sqlite.exec(`ALTER TABLE tasks ADD COLUMN rewind_session_id TEXT`);
  } catch {
    // Column already exists, ignore error
  }
  try {
    sqlite.exec(`ALTER TABLE tasks ADD COLUMN rewind_message_uuid TEXT`);
  } catch {
    // Column already exists, ignore error
  }

  // Migration: Add last_model column to tasks for per-task model selection
  try {
    sqlite.exec(`ALTER TABLE tasks ADD COLUMN last_model TEXT`);
  } catch {
    // Column already exists, ignore error
  }

  // Migration: Add usage tracking columns to attempts
  const usageColumns = [
    { name: 'total_tokens', type: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'input_tokens', type: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'output_tokens', type: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'cache_creation_tokens', type: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'cache_read_tokens', type: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'total_cost_usd', type: "TEXT NOT NULL DEFAULT '0'" },
    { name: 'num_turns', type: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'duration_ms', type: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'context_used', type: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'context_limit', type: 'INTEGER NOT NULL DEFAULT 200000' },
    { name: 'context_percentage', type: 'INTEGER NOT NULL DEFAULT 0' },
    { name: 'baseline_context', type: 'INTEGER NOT NULL DEFAULT 0' },
  ];
  for (const col of usageColumns) {
    try {
      sqlite.exec(`ALTER TABLE attempts ADD COLUMN ${col.name} ${col.type}`);
    } catch {
      // Column already exists, ignore error
    }
  }

  // Migration: Add output_format and output_schema columns for custom output formatting
  const outputFormatColumns = [
    { name: 'output_format', type: 'TEXT' },
    { name: 'output_schema', type: 'TEXT' },
  ];
  for (const col of outputFormatColumns) {
    try {
      sqlite.exec(`ALTER TABLE attempts ADD COLUMN ${col.name} ${col.type}`);
    } catch {
      // Column already exists, ignore error
    }
  }

  // App Settings table
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
    );
  `);
}

// Initialize on first import
initDb();

export { schema };
