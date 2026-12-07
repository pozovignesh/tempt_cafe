import { db } from './client.mjs';

/**
 * Ordered list of migrations. Each migration has a unique `id` (zero-padded
 * sequence), a human `name`, and an `up(db)` that runs the schema change.
 *
 * Migrations must be idempotent where possible (CREATE TABLE IF NOT EXISTS,
 * CREATE INDEX IF NOT EXISTS) so that adopting an already-populated database
 * never destroys data.
 */
export const MIGRATIONS = [
  {
    id: '0001',
    name: 'initial_schema',
    async up(database) {
      const DDL = [
        `CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          username TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          role TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          pin_code TEXT,
          active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS settings (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          data_json TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS categories (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          slug TEXT NOT NULL,
          description TEXT,
          image TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          active INTEGER NOT NULL DEFAULT 1
        )`,
        `CREATE TABLE IF NOT EXISTS menu_items (
          id TEXT PRIMARY KEY,
          code TEXT,
          name TEXT NOT NULL,
          category TEXT NOT NULL,
          description TEXT,
          price REAL NOT NULL,
          cost_price REAL,
          tax_rate REAL NOT NULL DEFAULT 0,
          hsn_code TEXT,
          available INTEGER NOT NULL DEFAULT 1,
          veg INTEGER NOT NULL DEFAULT 1,
          featured INTEGER NOT NULL DEFAULT 0,
          track_stock INTEGER NOT NULL DEFAULT 0,
          stock_qty REAL,
          low_stock_alert REAL,
          image TEXT
        )`,
        `CREATE TABLE IF NOT EXISTS orders (
          id TEXT PRIMARY KEY,
          bill_no TEXT NOT NULL,
          created_at TEXT NOT NULL,
          data_json TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS held_orders (
          id TEXT PRIMARY KEY,
          created_at TEXT NOT NULL,
          data_json TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS kot_tickets (
          id TEXT PRIMARY KEY,
          kot_no TEXT NOT NULL,
          status TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          data_json TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS companies (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          business_type TEXT NOT NULL DEFAULT 'Cafe & Restaurant',
          phone TEXT,
          address TEXT,
          logo TEXT,
          active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL
        )`,
        `CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at)`,
      ];
      for (const statement of DDL) {
        await database.execute(statement);
      }
    },
  },
];

export async function runMigrations(database = db) {
  await database.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    )
  `);

  const appliedRows = await database.execute('SELECT id FROM schema_migrations');
  const applied = new Set(
    (appliedRows.rows || []).map((r) => (Array.isArray(r) ? r[0] : r.id))
  );

  const pending = MIGRATIONS.filter((m) => !applied.has(m.id));
  for (const migration of pending) {
    await migration.up(database);
    await database.execute({
      sql: 'INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)',
      args: [migration.id, migration.name, new Date().toISOString()],
    });
  }
  return { applied: applied.size + pending.length, pending: pending.length, ran: pending.map((m) => m.id) };
}
