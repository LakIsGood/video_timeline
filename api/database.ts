import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'
import { config } from './config.js'

let db: Database.Database

export function initDatabase(): Database.Database {
  const dbDir = path.dirname(config.db.path)
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true })
  }

  db = new Database(config.db.path)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  db.exec(`
    CREATE TABLE IF NOT EXISTS analyses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      video_filename VARCHAR(500) NOT NULL,
      video_path VARCHAR(1000) NOT NULL,
      status VARCHAR(20) DEFAULT 'queued' CHECK (status IN ('queued', 'extracting', 'analyzing', 'completed', 'failed')),
      progress INTEGER DEFAULT 0,
      summary_overview TEXT,
      summary_key_findings TEXT,
      error_message TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_analyses_status ON analyses(status);
    CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses(created_at DESC);

    CREATE TABLE IF NOT EXISTS timeline_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      analysis_id INTEGER NOT NULL,
      timestamp REAL NOT NULL,
      title VARCHAR(200) NOT NULL,
      event_description TEXT NOT NULL,
      category VARCHAR(30) NOT NULL CHECK (category IN ('key_moment', 'narration', 'scene_change', 'data_display', 'interaction')),
      importance VARCHAR(10) NOT NULL DEFAULT 'medium' CHECK (importance IN ('high', 'medium', 'low')),
      is_key_frame BOOLEAN NOT NULL DEFAULT 0,
      segment_note TEXT,
      frame_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_timeline_events_analysis_id ON timeline_events(analysis_id);
    CREATE INDEX IF NOT EXISTS idx_timeline_events_timestamp ON timeline_events(timestamp);
    CREATE INDEX IF NOT EXISTS idx_timeline_events_category ON timeline_events(category);
    CREATE INDEX IF NOT EXISTS idx_timeline_events_importance ON timeline_events(importance);

    CREATE TABLE IF NOT EXISTS frames (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      analysis_id INTEGER NOT NULL,
      timestamp REAL NOT NULL,
      image_path VARCHAR(1000) NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_frames_analysis_id ON frames(analysis_id);
  `)

  const columns = db.prepare("PRAGMA table_info(timeline_events)").all() as { name: string }[]
  const columnNames = columns.map(c => c.name)
  if (!columnNames.includes('segment_note')) {
    db.exec('ALTER TABLE timeline_events ADD COLUMN segment_note TEXT')
  }
  if (!columnNames.includes('is_key_frame')) {
    db.exec('ALTER TABLE timeline_events ADD COLUMN is_key_frame BOOLEAN NOT NULL DEFAULT 0')
  }

  return db
}

export function getDb(): Database.Database {
  if (!db) {
    return initDatabase()
  }
  return db
}
