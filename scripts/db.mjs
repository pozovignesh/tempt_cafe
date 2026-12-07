import fs from 'node:fs';
import path from 'node:path';
import { db, dbPath, dbKind } from '../server/db/client.mjs';
import { ensureSchema } from '../server/db/schema.mjs';
import { runMigrations, MIGRATIONS } from '../server/db/migrations.mjs';
import {
  seedIfEmpty,
  pruneOrders,
  resetDatabaseToDemo,
  getBootstrapData,
} from '../server/db/queries.mjs';

const TABLES = [
  'users', 'settings', 'categories', 'menu_items', 'orders',
  'held_orders', 'kot_tickets', 'companies', 'schema_migrations',
];

function usage() {
  console.log(`TemptCafe DB maintenance (${dbKind}: ${dbPath})

Usage: node scripts/db.mjs <command> [args]

Commands:
  migrate              Run pending schema migrations
  status               Show migrations + per-table row counts + file size
  backup [dir]         Copy DB (+ -wal/-shm) to a timestamped folder (default: backups/)
  integrity            Run PRAGMA integrity_check + quick_check
  vacuum               Reclaim space (VACUUM)
  prune [days]         Delete bills older than N days (default 30)
  seed                 Seed demo data if tables are empty
  reset                Reset all data to demo defaults
`);
}

async function cmdMigrate() {
  await db.execute('PRAGMA journal_mode = WAL;');
  const res = await runMigrations(db);
  console.log(`migrations: applied=${res.applied}, newly run=${res.pending} (${res.ran.join(', ') || 'none'})`);
}

async function cmdStatus() {
  await ensureSchema();
  const appliedRows = await db.execute('SELECT id, name, applied_at FROM schema_migrations ORDER BY id');
  const applied = (appliedRows.rows || []).map((r) =>
    Array.isArray(r) ? { id: r[0], name: r[1], applied_at: r[2] } : r
  );
  console.log('Migrations:');
  for (const m of MIGRATIONS) {
    const a = applied.find((x) => x.id === m.id);
    console.log(`  ${m.id} ${m.name}  ${a ? 'applied ' + a.applied_at : 'PENDING'}`);
  }
  console.log('\nTable counts:');
  for (const t of TABLES) {
    try {
      const r = await db.execute(`SELECT COUNT(*) AS c FROM ${t}`);
      const row = (r.rows || [])[0];
      const n = Array.isArray(row) ? row[0] : row?.c;
      console.log(`  ${t.padEnd(18)} ${n}`);
    } catch (e) {
      console.log(`  ${t.padEnd(18)} (missing)`);
    }
  }
  try {
    const st = fs.statSync(dbPath);
    console.log(`\nDB file: ${dbPath}  (${(st.size / 1024).toFixed(1)} KB)`);
  } catch {}
}

async function cmdBackup(dir) {
  await ensureSchema();
  const base = path.resolve(process.cwd(), dir || 'backups');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = path.join(base, `temptcafe-${stamp}`);
  fs.mkdirSync(dest, { recursive: true });
  const files = [dbPath, dbPath + '-wal', dbPath + '-shm'];
  let copied = 0;
  for (const f of files) {
    if (fs.existsSync(f)) {
      fs.copyFileSync(f, path.join(dest, path.basename(f)));
      copied++;
    }
  }
  console.log(`backup: ${copied} file(s) -> ${dest}`);
}

async function cmdIntegrity() {
  await ensureSchema();
  const ic = await db.execute('PRAGMA integrity_check;');
  const qc = await db.execute('PRAGMA quick_check;');
  const icRow = (ic.rows || [])[0];
  const qcRow = (qc.rows || [])[0];
  const icVal = Array.isArray(icRow) ? icRow[0] : icRow?.integrity_check;
  const qcVal = Array.isArray(qcRow) ? qcRow[0] : qcRow?.quick_check;
  console.log('integrity_check:', icVal);
  console.log('quick_check:    ', qcVal);
}

async function cmdVacuum() {
  await ensureSchema();
  await db.execute('VACUUM;');
  console.log('vacuum: done');
}

async function cmdPrune(days) {
  const n = Number(days || 30);
  await ensureSchema();
  const res = await pruneOrders(n);
  console.log(`prune: cutoff=${res.cutoff}, deleted=${res.deleted}`);
}

async function cmdSeed() {
  await ensureSchema();
  await seedIfEmpty();
  console.log('seed: done (only fills empty tables)');
}

async function cmdReset() {
  await ensureSchema();
  await resetDatabaseToDemo();
  console.log('reset: demo data restored');
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  try {
    switch (cmd) {
      case 'migrate': await cmdMigrate(); break;
      case 'status': await cmdStatus(); break;
      case 'backup': await cmdBackup(args[0]); break;
      case 'integrity': await cmdIntegrity(); break;
      case 'vacuum': await cmdVacuum(); break;
      case 'prune': await cmdPrune(args[0]); break;
      case 'seed': await cmdSeed(); break;
      case 'reset': await cmdReset(); break;
      default:
        usage();
        process.exitCode = cmd ? 1 : 0;
        return;
    }
  } catch (err) {
    console.error('DB maintenance error:', err?.message || err);
    process.exitCode = 1;
  } finally {
    try { db.close(); } catch {}
  }
}

main();
