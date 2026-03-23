import Database from 'better-sqlite3'
import path from 'path'
import { app } from 'electron'
import fs from 'fs'

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!db) {
    const userDataPath = app.getPath('userData')
    const dbPath = path.join(userDataPath, 'corpus.db')
    db = new Database(dbPath)
    db.pragma('journal_mode = WAL')
    initSchema(db)
  }
  return db
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS scan_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      label TEXT
    );

    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER REFERENCES scan_sessions(id),
      full_path TEXT NOT NULL,
      extension TEXT,
      size_bytes INTEGER,
      modified_at TEXT,
      included INTEGER DEFAULT 1,
      extraction_status TEXT DEFAULT 'pending',
      extracted_text TEXT,
      description TEXT,
      category TEXT,
      category_scores TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_files_session ON files(session_id);
    CREATE INDEX IF NOT EXISTS idx_files_session_cat ON files(session_id, category);

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER REFERENCES scan_sessions(id),
      name TEXT NOT NULL,
      file_count INTEGER DEFAULT 0,
      type_breakdown TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_categories_session ON categories(session_id);
  `)
}

export function createSession(label?: string): number {
  const db = getDb()
  const result = db
    .prepare('INSERT INTO scan_sessions (created_at, label) VALUES (?, ?)')
    .run(new Date().toISOString(), label ?? null)
  return result.lastInsertRowid as number
}

export function insertFiles(sessionId: number, files: Array<{
  full_path: string
  extension: string
  size_bytes: number
  modified_at: string
}>): number[] {
  const db = getDb()
  const insert = db.prepare(
    `INSERT INTO files (session_id, full_path, extension, size_bytes, modified_at, included)
     VALUES (?, ?, ?, ?, ?, 1)`
  )
  const insertMany = db.transaction((rows: typeof files) => {
    return rows.map((r) =>
      insert.run(sessionId, r.full_path, r.extension, r.size_bytes, r.modified_at).lastInsertRowid as number
    )
  })
  return insertMany(files)
}

export function getFilesForSession(sessionId: number): any[] {
  const db = getDb()
  return db
    .prepare('SELECT * FROM files WHERE session_id = ? ORDER BY id ASC')
    .all(sessionId)
}

export function updateFileExtraction(
  id: number,
  status: string,
  extractedText: string | null
): void {
  const db = getDb()
  db.prepare(
    `UPDATE files SET extraction_status = ?, extracted_text = ? WHERE id = ?`
  ).run(status, extractedText, id)
}

export function updateFileCategory(
  id: number,
  category: string,
  categoryScores: string,
  description: string
): void {
  const db = getDb()
  db.prepare(
    `UPDATE files SET category = ?, category_scores = ?, description = ? WHERE id = ?`
  ).run(category, categoryScores, description, id)
}

export function upsertCategory(
  sessionId: number,
  name: string,
  fileCount: number,
  typeBreakdown: string
): void {
  const db = getDb()
  const existing = db
    .prepare('SELECT id FROM categories WHERE session_id = ? AND name = ?')
    .get(sessionId, name)
  if (existing) {
    db.prepare(
      'UPDATE categories SET file_count = ?, type_breakdown = ? WHERE session_id = ? AND name = ?'
    ).run(fileCount, typeBreakdown, sessionId, name)
  } else {
    db.prepare(
      'INSERT INTO categories (session_id, name, file_count, type_breakdown) VALUES (?, ?, ?, ?)'
    ).run(sessionId, name, fileCount, typeBreakdown)
  }
}

export function getCategoriesForSession(sessionId: number): any[] {
  const db = getDb()
  return db
    .prepare('SELECT * FROM categories WHERE session_id = ? AND file_count > 0 ORDER BY file_count DESC')
    .all(sessionId)
}

export function getCategoryFilesForSession(
  sessionId: number,
  category: string,
  publicSafe: boolean
): any[] {
  const db = getDb()
  if (publicSafe) {
    return db
      .prepare(
        `SELECT id, session_id, extension, size_bytes, description, category
         FROM files
         WHERE session_id = ? AND category = ? AND included = 1
         ORDER BY id ASC`
      )
      .all(sessionId, category)
  }
  return db
    .prepare(
      `SELECT id, session_id, full_path, extension, size_bytes, modified_at,
              description, category, extraction_status
       FROM files
       WHERE session_id = ? AND category = ? AND included = 1
       ORDER BY id ASC`
    )
    .all(sessionId, category)
}

export function closeDb(): void {
  if (db) {
    db.close()
    db = null
  }
}
