import fs from 'node:fs';
import path from 'node:path';
import { db, PROJECT_ROOT } from './client.mjs';
import { hashPassword } from '../auth.mjs';

const MOCKS_DIR = path.join(PROJECT_ROOT, 'src', 'mocks');
const BATCH_SIZE = 100;

function readMockJson(filename, fallback) {
  try {
    const raw = fs.readFileSync(path.join(MOCKS_DIR, filename), 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/** Rows may come back as objects or as arrays + columns — normalise to objects. */
function toObjects(resultSet) {
  if (!resultSet || !Array.isArray(resultSet.rows)) return [];
  return resultSet.rows.map((row) => {
    if (!Array.isArray(row)) return row;
    const obj = {};
    resultSet.columns.forEach((col, index) => {
      obj[col] = row[index];
    });
    return obj;
  });
}

async function allRows(sql, args = []) {
  return toObjects(await db.execute({ sql, args }));
}

async function firstRow(sql, args = []) {
  const rows = await allRows(sql, args);
  return rows[0] ?? null;
}

async function writeBatch(statements) {
  for (let i = 0; i < statements.length; i += BATCH_SIZE) {
    await db.batch(statements.slice(i, i + BATCH_SIZE), 'write');
  }
}

/* ------------------------------- settings ------------------------------- */

export async function saveSettingsRow(settings) {
  await db.execute({
    sql: 'INSERT OR REPLACE INTO settings (id, data_json) VALUES (1, ?)',
    args: [JSON.stringify(settings)],
  });
}

async function getSettings() {
  const row = await firstRow('SELECT data_json FROM settings WHERE id = 1');
  return row ? JSON.parse(row.data_json) : readMockJson('shopSettings.json', {});
}

/* ------------------------------- catalog -------------------------------- */

export async function replaceCategories(list) {
  const statements = ['DELETE FROM categories'];
  const sql = `
    INSERT INTO categories (id, name, slug, description, image, sort_order, active)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;
  for (const c of list) {
    statements.push({
      sql,
      args: [
        c.id,
        c.name,
        c.slug || '',
        c.description ?? null,
        c.image ?? null,
        Number(c.sortOrder ?? 0),
        c.active === false ? 0 : 1,
      ],
    });
  }
  await writeBatch(statements);
}

export async function replaceMenu(list) {
  const statements = ['DELETE FROM menu_items'];
  const sql = `
    INSERT INTO menu_items (
      id, code, name, category, description, price, cost_price, tax_rate,
      hsn_code, available, veg, featured, track_stock, stock_qty, low_stock_alert, image
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  for (const m of list) {
    statements.push({
      sql,
      args: [
        m.id,
        m.code ?? null,
        m.name,
        m.category,
        m.description ?? null,
        Number(m.price ?? 0),
        m.costPrice !== undefined && m.costPrice !== null ? Number(m.costPrice) : null,
        Number(m.taxRate ?? 0),
        m.hsnCode ?? null,
        m.available === false ? 0 : 1,
        m.veg === false ? 0 : 1,
        m.featured ? 1 : 0,
        m.trackStock ? 1 : 0,
        m.stockQty !== undefined && m.stockQty !== null ? Number(m.stockQty) : null,
        m.lowStockAlert !== undefined && m.lowStockAlert !== null ? Number(m.lowStockAlert) : null,
        m.image ?? null,
      ],
    });
  }
  await writeBatch(statements);
}

/* -------------------------------- orders -------------------------------- */

export async function upsertOrder(order) {
  await db.execute({
    sql: 'INSERT OR REPLACE INTO orders (id, bill_no, created_at, data_json) VALUES (?, ?, ?, ?)',
    args: [order.id, order.billNo || '', order.createdAt || new Date().toISOString(), JSON.stringify(order)],
  });
}

export async function replaceOrders(list) {
  const statements = ['DELETE FROM orders'];
  const sql = 'INSERT INTO orders (id, bill_no, created_at, data_json) VALUES (?, ?, ?, ?)';
  for (const o of list) {
    statements.push({
      sql,
      args: [o.id, o.billNo || '', o.createdAt || new Date().toISOString(), JSON.stringify(o)],
    });
  }
  await writeBatch(statements);
}

export async function replaceHeldOrders(list) {
  const statements = ['DELETE FROM held_orders'];
  const sql = 'INSERT INTO held_orders (id, created_at, data_json) VALUES (?, ?, ?)';
  for (const h of list) {
    statements.push({
      sql,
      args: [h.id, h.createdAt || new Date().toISOString(), JSON.stringify(h)],
    });
  }
  await writeBatch(statements);
}

export async function replaceKotTickets(list) {
  const statements = ['DELETE FROM kot_tickets'];
  const sql = `
    INSERT INTO kot_tickets (id, kot_no, status, created_at, updated_at, data_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  for (const k of list) {
    statements.push({
      sql,
      args: [
        k.id,
        k.kotNo || '',
        k.status || 'pending',
        k.createdAt || new Date().toISOString(),
        k.updatedAt || k.createdAt || new Date().toISOString(),
        JSON.stringify(k),
      ],
    });
  }
  await writeBatch(statements);
}

/** Single KOT upsert: merge one ticket (new or updated) without touching others. */
export async function upsertKotTicket(k) {
  await db.execute({
    sql: `INSERT OR REPLACE INTO kot_tickets (id, kot_no, status, created_at, updated_at, data_json)
    VALUES (?, ?, ?, ?, ?, ?)`,
    args: [
      k.id,
      k.kotNo || '',
      k.status || 'pending',
      k.createdAt || new Date().toISOString(),
      k.updatedAt || k.createdAt || new Date().toISOString(),
      JSON.stringify(k),
    ],
  });
}

/* ------------------------------- bootstrap ------------------------------ */

/** KOT tickets only (small payload for the live sync poll). */
export async function getKotTickets() {
  const rows = await allRows('SELECT data_json FROM kot_tickets ORDER BY created_at DESC');
  return rows.map((r) => {
    try {
      return JSON.parse(r.data_json);
    } catch {
      return null;
    }
  }).filter(Boolean);
}

export async function getBootstrapData() {
  const results = await db.batch(
    [
      'SELECT data_json FROM settings WHERE id = 1',
      'SELECT * FROM categories ORDER BY sort_order ASC',
      'SELECT * FROM menu_items',
      'SELECT data_json FROM orders ORDER BY created_at DESC',
      'SELECT data_json FROM held_orders ORDER BY created_at DESC',
      'SELECT data_json FROM kot_tickets ORDER BY created_at DESC',
    ],
    'read'
  );

  const settingsRows = toObjects(results[0]);
  const settings = settingsRows.length
    ? JSON.parse(settingsRows[0].data_json)
    : readMockJson('shopSettings.json', {});

  const categories = toObjects(results[1]).map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description ?? undefined,
    image: r.image ?? undefined,
    sortOrder: r.sort_order,
    active: Boolean(r.active),
  }));

  const menu = toObjects(results[2]).map((r) => ({
    id: r.id,
    code: r.code ?? undefined,
    name: r.name,
    category: r.category,
    description: r.description ?? undefined,
    price: r.price,
    costPrice: r.cost_price ?? undefined,
    taxRate: r.tax_rate,
    hsnCode: r.hsn_code ?? undefined,
    available: Boolean(r.available),
    veg: Boolean(r.veg),
    featured: Boolean(r.featured),
    trackStock: Boolean(r.track_stock),
    stockQty: r.stock_qty ?? undefined,
    lowStockAlert: r.low_stock_alert ?? undefined,
    image: r.image ?? undefined,
  }));

  const orders = toObjects(results[3]).map((r) => JSON.parse(r.data_json));
  const heldOrders = toObjects(results[4]).map((r) => JSON.parse(r.data_json));
  const kotTickets = toObjects(results[5]).map((r) => JSON.parse(r.data_json));

  return { settings, categories, menu, orders, heldOrders, kotTickets };
}

/* ------------------------------- companies ------------------------------ */

export async function listCompanies() {
  return (await allRows('SELECT * FROM companies ORDER BY created_at ASC')).map((r) => ({
    id: r.id,
    name: r.name,
    businessType: r.business_type,
    phone: r.phone || '',
    address: r.address || '',
    logo: r.logo || './temptlogo.JPG',
    active: Boolean(r.active),
    createdAt: r.created_at,
  }));
}

export async function upsertCompany(company) {
  const existing = await firstRow('SELECT * FROM companies WHERE id = ?', [company.id]);
  const active = company.active === false ? 0 : 1;
  if (existing) {
    await db.execute({
      sql: `UPDATE companies
            SET name = ?, business_type = ?, phone = ?, address = ?, logo = ?, active = ?
            WHERE id = ?`,
      args: [
        company.name,
        company.businessType || 'Cafe & Restaurant',
        company.phone || '',
        company.address || '',
        company.logo || './logo.png',
        active,
        company.id,
      ],
    });
  } else {
    await db.execute({
      sql: `INSERT INTO companies (id, name, business_type, phone, address, logo, active, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        company.id,
        company.name,
        company.businessType || 'Cafe & Restaurant',
        company.phone || '',
        company.address || '',
        company.logo || './logo.png',
        active,
        new Date().toISOString(),
      ],
    });
  }
  const all = await listCompanies();
  return all.find((c) => c.id === company.id);
}

export async function deleteCompany(id) {
  await db.execute({ sql: 'DELETE FROM companies WHERE id = ?', args: [id] });
}

/* --------------------------------- users -------------------------------- */

export async function listUsers() {
  return allRows('SELECT * FROM users ORDER BY created_at ASC');
}

export async function getUserById(id) {
  return firstRow('SELECT * FROM users WHERE id = ? AND active = 1', [id]);
}

export async function getUserByUsername(username) {
  return firstRow('SELECT * FROM users WHERE lower(username) = ? AND active = 1', [username]);
}

export async function getUserByPin(pin) {
  return firstRow('SELECT * FROM users WHERE pin_code = ? AND active = 1', [pin]);
}

export async function getUserRowById(id) {
  return firstRow('SELECT * FROM users WHERE id = ?', [id]);
}

export async function upsertUser(user) {
  const existing = await getUserRowById(user.id);
  if (existing) {
    const nextHash = user.password ? hashPassword(user.password) : existing.password_hash;
    await db.execute({
      sql: `UPDATE users
            SET username = ?, name = ?, role = ?, password_hash = ?, pin_code = ?, active = ?
            WHERE id = ?`,
      args: [user.username, user.name, user.role, nextHash, user.pinCode, user.active, user.id],
    });
  } else {
    await db.execute({
      sql: `INSERT INTO users (id, username, name, role, password_hash, pin_code, active, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        user.id,
        user.username,
        user.name,
        user.role,
        hashPassword(user.password),
        user.pinCode,
        user.active,
        new Date().toISOString(),
      ],
    });
  }
  return getUserRowById(user.id);
}

export async function deleteUserRow(id) {
  await db.execute({ sql: 'DELETE FROM users WHERE id = ?', args: [id] });
}

/* -------------------------------- reports ------------------------------- */

/** Aggregate completed bills between two ISO timestamps straight from the SQLite rows. */
export async function getSalesSummary(fromIso, toIso) {
  const completed = "json_extract(data_json, '$.status') = 'completed'";
  const totalsSql = `
    SELECT
      COUNT(*) AS bills,
      COALESCE(SUM(CAST(json_extract(data_json, '$.total') AS REAL)), 0) AS gross,
      COALESCE(SUM(CAST(json_extract(data_json, '$.subtotal') AS REAL)), 0) AS subtotal,
      COALESCE(SUM(CAST(json_extract(data_json, '$.taxAmount') AS REAL)), 0) AS tax,
      COALESCE(SUM(CAST(json_extract(data_json, '$.discountAmount') AS REAL)), 0) AS discount,
      COALESCE(SUM(CAST(json_extract(data_json, '$.paymentSplit.cash') AS REAL)), 0) AS cash,
      COALESCE(SUM(CAST(json_extract(data_json, '$.paymentSplit.upi') AS REAL)), 0) AS upi,
      COALESCE(SUM(CAST(json_extract(data_json, '$.paymentSplit.card') AS REAL)), 0) AS card
    FROM orders
    WHERE ${completed} AND created_at >= ? AND created_at <= ?
  `;
  const dailySql = `
    SELECT
      substr(created_at, 1, 10) AS day,
      COUNT(*) AS bills,
      COALESCE(SUM(CAST(json_extract(data_json, '$.total') AS REAL)), 0) AS total
    FROM orders
    WHERE ${completed} AND created_at >= ? AND created_at <= ?
    GROUP BY day
    ORDER BY day ASC
  `;

  const [totalsRes, dailyRes] = [
    await firstRow(totalsSql, [fromIso, toIso]),
    await allRows(dailySql, [fromIso, toIso]),
  ];

  return {
    from: fromIso,
    to: toIso,
    bills: Number(totalsRes?.bills ?? 0),
    gross: Number(totalsRes?.gross ?? 0),
    subtotal: Number(totalsRes?.subtotal ?? 0),
    tax: Number(totalsRes?.tax ?? 0),
    discount: Number(totalsRes?.discount ?? 0),
    paymentSplit: {
      cash: Number(totalsRes?.cash ?? 0),
      upi: Number(totalsRes?.upi ?? 0),
      card: Number(totalsRes?.card ?? 0),
    },
    daily: dailyRes.map((r) => ({
      date: r.day,
      bills: Number(r.bills),
      total: Number(r.total),
    })),
  };
}

/* ------------------------------- retention ------------------------------ */

/** Delete sales rows older than N days (cloud only; never touches local data). */
export async function pruneOrders(days = 30) {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const result = await db.execute({
    sql: 'DELETE FROM orders WHERE created_at < ?',
    args: [cutoff],
  });
  return { cutoff, deleted: Number(result.rowsAffected ?? 0) };
}

/* ------------------------------ seed / reset ---------------------------- */

export async function seedIfEmpty() {
  const userCount = Number((await firstRow('SELECT COUNT(*) AS cnt FROM users'))?.cnt ?? 0);
  if (userCount === 0) {
    const now = new Date().toISOString();
    await writeBatch([
      {
        sql: `INSERT INTO users (id, username, name, role, password_hash, pin_code, active, created_at)
              VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        args: ['usr_admin', 'admin', 'TemptCafe Owner', 'owner', hashPassword('admin123'), '1234', now],
      },
      {
        sql: `INSERT INTO users (id, username, name, role, password_hash, pin_code, active, created_at)
              VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        args: ['usr_cashier', 'cashier', 'Counter Cashier', 'cashier', hashPassword('cashier123'), '1111', now],
      },
      {
        sql: `INSERT INTO users (id, username, name, role, password_hash, pin_code, active, created_at)
              VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        args: ['usr_kitchen', 'kitchen', 'Kitchen Display', 'kitchen', hashPassword('kitchen123'), '2222', now],
      },
    ]);
  }

  const settingsCount = Number((await firstRow('SELECT COUNT(*) AS cnt FROM settings'))?.cnt ?? 0);
  if (settingsCount === 0) {
    await saveSettingsRow(readMockJson('shopSettings.json', {}));
  }

  const catCount = Number((await firstRow('SELECT COUNT(*) AS cnt FROM categories'))?.cnt ?? 0);
  if (catCount === 0) {
    await replaceCategories(readMockJson('categories.json', []));
  }

  const menuCount = Number((await firstRow('SELECT COUNT(*) AS cnt FROM menu_items'))?.cnt ?? 0);
  if (menuCount === 0) {
    await replaceMenu(readMockJson('menuItems.json', []));
  }

  const orderCount = Number((await firstRow('SELECT COUNT(*) AS cnt FROM orders'))?.cnt ?? 0);
  if (orderCount === 0) {
    await replaceOrders(readMockJson('orders.json', []));
  }

  const heldCount = Number((await firstRow('SELECT COUNT(*) AS cnt FROM held_orders'))?.cnt ?? 0);
  if (heldCount === 0) {
    await replaceHeldOrders(readMockJson('heldOrders.json', []));
  }

  const kotCount = Number((await firstRow('SELECT COUNT(*) AS cnt FROM kot_tickets'))?.cnt ?? 0);
  if (kotCount === 0) {
    await replaceKotTickets(readMockJson('kotTickets.json', []));
  }

  const companyCount = Number((await firstRow('SELECT COUNT(*) AS cnt FROM companies'))?.cnt ?? 0);
  if (companyCount === 0) {
    const s = await getSettings();
    await db.execute({
      sql: `INSERT INTO companies (id, name, business_type, phone, address, logo, active, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      args: [
        'comp-default',
        s.shopName || 'TemptCafe',
        'Cafe & Restaurant',
        s.phone || '',
        s.address || '',
        s.shopLogo || './temptlogo.JPG',
        new Date().toISOString(),
      ],
    });
  }
}

/* ------------------------------ maintenance ----------------------------- */

const MAINTENANCE_TABLES = [
  'users', 'settings', 'categories', 'menu_items', 'orders',
  'held_orders', 'kot_tickets', 'companies', 'schema_migrations',
];

export async function getDatabaseStatus() {
  const counts = {};
  for (const t of MAINTENANCE_TABLES) {
    try {
      counts[t] = Number((await firstRow(`SELECT COUNT(*) AS cnt FROM ${t}`))?.cnt ?? 0);
    } catch {
      counts[t] = null;
    }
  }
  const migrations = await allRows('SELECT id, name, applied_at FROM schema_migrations ORDER BY id');
  return { tables: counts, migrations };
}

export async function resetDatabaseToDemo() {
  await saveSettingsRow(readMockJson('shopSettings.json', {}));
  await replaceCategories(readMockJson('categories.json', []));
  await replaceMenu(readMockJson('menuItems.json', []));
  await replaceOrders(readMockJson('orders.json', []));
  await replaceHeldOrders(readMockJson('heldOrders.json', []));
  await replaceKotTickets(readMockJson('kotTickets.json', []));
  return getBootstrapData();
}
