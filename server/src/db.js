import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
const schemaPath = fileURLToPath(new URL('./schema.sql', import.meta.url));

/**
 * Open a SQLite database and apply the idempotent schema.
 * `:memory:` is supported and used by the test suite.
 */
export function openDatabase(filePath) {
  if (filePath !== ':memory:') {
    mkdirSync(path.dirname(filePath), { recursive: true });
  }
  const db = new DatabaseSync(filePath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  if (filePath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec(schema);
  return db;
}

export function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (error) {
    try { db.exec('ROLLBACK;'); } catch { /* ignore rollback errors */ }
    throw error;
  }
}

export function tableCount(db, table) {
  const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get();
  return Number(row?.count || 0);
}

export { schemaPath };
