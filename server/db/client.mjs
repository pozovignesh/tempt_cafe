import fs from 'node:fs';
import path from 'node:path';
import { createLocalClient } from './local-client.mjs';

/**
 * Everything (menu, bills, staff, settings) lives in one local SQLite file:
 *   data/temptcafe.db
 * DB_PATH overrides the file, which the scripts/tests use.
 */
const dbFile = path.resolve(process.cwd(), process.env.DB_PATH || 'data/temptcafe.db');

try {
  fs.mkdirSync(path.dirname(dbFile), { recursive: true });
} catch {
  // Best effort; the SQLite handle reports the real error if the folder is unusable.
}

export const dbUrl = `file:${dbFile}`;
export const dbKind = 'sqlite';
export const dbPath = dbFile;

export const db = createLocalClient(dbUrl);
