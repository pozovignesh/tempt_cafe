import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Thin async wrapper around node:sqlite (built into Node, no native deps).
 * Every query in the app awaits execute() / batch() and gets
 * { columns, rows, rowsAffected } back.
 */
const READ_SQL = /^\s*(select|with|pragma|explain|values)\b/i;

function normalize(statement) {
  if (typeof statement === 'string') return { sql: statement, args: [] };
  return { sql: statement.sql, args: statement.args || [] };
}

export function createLocalClient(url) {
  const raw = url.replace(/^file:/, '');
  const isMemory = raw === ':memory:';
  const filePath = isMemory ? ':memory:' : path.resolve(process.cwd(), raw);

  if (!isMemory) {
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
    } catch {
      // Directory creation is best effort; DatabaseSync reports the real error.
    }
  }

  const handle = new DatabaseSync(filePath);

  const run = (statement) => {
    const { sql, args } = normalize(statement);
    const prepared = handle.prepare(sql);
    if (READ_SQL.test(sql)) {
      const objects = prepared.all(...args);
      const columns = objects.length > 0 ? Object.keys(objects[0]) : [];
      return {
        columns,
        rows: objects.map((row) => columns.map((col) => row[col])),
        rowsAffected: 0,
      };
    }
    const info = prepared.run(...args);
    return { columns: [], rows: [], rowsAffected: Number(info?.changes ?? 0) };
  };

  return {
    async execute(statement) {
      return run(statement);
    },
    async batch(statements, mode) {
      const list = Array.isArray(statements) ? statements : [statements];
      const transactional = mode === 'write';
      if (transactional) handle.exec('BEGIN IMMEDIATE');
      try {
        const results = [];
        for (const statement of list) results.push(run(statement));
        if (transactional) handle.exec('COMMIT');
        return results;
      } catch (err) {
        if (transactional) {
          try {
            handle.exec('ROLLBACK');
          } catch {
            // ignore rollback errors
          }
        }
        throw err;
      }
    },
    close() {
      handle.close();
    },
  };
}
