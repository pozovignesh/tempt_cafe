import { db } from './client.mjs';
import { runMigrations } from './migrations.mjs';

let schemaReady = null;

/** Create/migrate tables once per process (cold start safe). */
export async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      await db.execute('PRAGMA journal_mode = WAL;');
      await runMigrations(db);
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}
