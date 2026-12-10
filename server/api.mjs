import crypto from 'node:crypto';
import { hashPassword, signToken, verifyPassword, verifyToken } from './auth.mjs';
import { dbKind } from './db/client.mjs';
import { ensureSchema } from './db/schema.mjs';
import {
  deleteCompany,
  deleteUserRow,
  getBootstrapData,
  getDatabaseStatus,
  getKotTickets,
  getSalesSummary,
  getUserById,
  getUserByPin,
  getUserRowById,
  getUserByUsername,
  listCompanies,
  listUsers,
  pruneOrders,
  replaceCategories,
  replaceHeldOrders,
  replaceKotTickets,
  replaceMenu,
  replaceOrders,
  resetDatabaseToDemo,
  saveSettingsRow,
  seedIfEmpty,
  upsertKotTicket,
  upsertCompany,
  upsertOrder,
  upsertUser,
} from './db/queries.mjs';

const MAX_BODY_BYTES = 15 * 1024 * 1024; // 15MB for base64 image uploads & JSON backups

// SSE clients for real-time KOT sync (free, no SignalR hub needed): pair -> Set<res>
const kotSseClients = new Map();
function broadcastKot(pair, payload) {
  const set = kotSseClients.get(String(pair || '').trim().toUpperCase());
  if (!set || set.size === 0) return;
  const msg = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of [...set]) {
    try {
      res.write(msg);
    } catch {
      set.delete(res);
    }
  }
}
const CRON_SECRET = String(process.env.CRON_SECRET || '');
const RETENTION_DAYS = 30;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
};

let readyPromise = null;

/** Ensure schema + demo seed exist (safe across serverless cold starts). */
export function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await ensureSchema();
      await seedIfEmpty();
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS_HEADERS });
  res.end(payload);
}

/**
 * Reads a JSON body from a plain Node request or from a Vercel Function request
 * (Vercel parses JSON bodies into req.body before the handler runs).
 */
function readJsonBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object') return Promise.resolve(req.body);
    if (typeof req.body === 'string' && req.body.length > 0) {
      try {
        return Promise.resolve(JSON.parse(req.body));
      } catch {
        return Promise.reject(new Error('Invalid JSON body'));
      }
    }
  }

  return new Promise((resolve, reject) => {
    if (req.readableEnded) {
      resolve({});
      return;
    }
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sanitizeUser(row) {
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: row.role,
    pinCode: row.pin_code || '',
    active: Boolean(row.active),
    createdAt: row.created_at,
  };
}

async function authenticate(req) {
  const header = req.headers?.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const payload = verifyToken(header.slice(7).trim());
  if (!payload) return null;
  const user = await getUserById(payload.sub);
  return user ? sanitizeUser(user) : null;
}

function isoDayStart(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/** Handles everything under /api. Returns false when the path is not an API route. */
export async function handleApi(req, res) {
  const url = new URL(req.url || '/', `http://${req.headers?.host || 'localhost'}`);
  const pathname = url.pathname;

  if (!pathname.startsWith('/api')) return false;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return true;
  }

  await ensureReady();

  try {
    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, { ok: true, db: dbKind });
      return true;
    }

    // Free real-time KOT sync via Server-Sent Events (no SignalR hub needed)
    if (req.method === 'GET' && pathname === '/api/kot/events') {
      const token = String(url.searchParams.get('token') || '').trim();
      const tokenPayload = verifyToken(token);
      if (!tokenPayload) {
        sendJson(res, 401, { error: 'Unauthorized' });
        return true;
      }
      const user = await getUserById(tokenPayload.sub);
      if (!user) {
        sendJson(res, 401, { error: 'Unauthorized' });
        return true;
      }
      const pair = String(url.searchParams.get('pair') || '').trim().toUpperCase();
      if (!pair) {
        sendJson(res, 400, { error: 'pair is required' });
        return true;
      }
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
        ...CORS_HEADERS,
      });
      res.flushHeaders?.();
      res.write(': connected\n\n');
      if (!kotSseClients.has(pair)) kotSseClients.set(pair, new Set());
      kotSseClients.get(pair).add(res);
      const heartbeat = setInterval(() => {
        try { res.write(': ping\n\n'); } catch { /* ignore */ }
      }, 10000);
      req.on('close', () => {
        clearInterval(heartbeat);
        const set = kotSseClients.get(pair);
        if (set) {
          set.delete(res);
          if (set.size === 0) kotSseClients.delete(pair);
        }
      });
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJsonBody(req);
      const username = String(body.username || '').trim().toLowerCase();
      const password = body.password !== undefined ? String(body.password) : '';
      const pin = body.pin !== undefined ? String(body.pin).trim() : '';

      let matched = null;
      if (pin && !username) {
        matched = await getUserByPin(pin);
      } else if (username) {
        const candidate = await getUserByUsername(username);
        if (candidate) {
          if (pin && candidate.pin_code === pin) {
            matched = candidate;
          } else if (password && verifyPassword(password, candidate.password_hash)) {
            matched = candidate;
          }
        }
      }

      if (!matched) {
        sendJson(res, 401, { error: 'Invalid username, password, or PIN' });
        return true;
      }

      const user = sanitizeUser(matched);
      sendJson(res, 200, { token: signToken(user), user });
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/cron/prune') {
      const header = String(req.headers?.authorization || '');
      if (!CRON_SECRET || header !== `Bearer ${CRON_SECRET}`) {
        sendJson(res, 401, { error: 'Unauthorized' });
        return true;
      }
      const result = await pruneOrders(RETENTION_DAYS);
      sendJson(res, 200, { ok: true, days: RETENTION_DAYS, ...result });
      return true;
    }

    const currentUser = await authenticate(req);
    if (!currentUser) {
      sendJson(res, 401, { error: 'Authentication required' });
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/auth/me') {
      sendJson(res, 200, { user: currentUser });
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/bootstrap') {
      sendJson(res, 200, await getBootstrapData());
      return true;
    }

    // Light KOT-only payload for the live sync fallback (a few KB, not the whole database)
    if (req.method === 'GET' && pathname === '/api/kot/tickets') {
      const tickets = await getKotTickets();
      const rev = tickets.reduce((max, t) => Math.max(max, Date.parse(t.updatedAt || t.createdAt || 0) || 0), 0);
      sendJson(res, 200, { tickets, rev });
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/db/status') {
      if (currentUser.role !== 'owner') {
        sendJson(res, 403, { error: 'Owner permission required' });
        return true;
      }
      sendJson(res, 200, await getDatabaseStatus());
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/sales/summary') {
      if (currentUser.role !== 'owner') {
        sendJson(res, 403, { error: 'Owner permission required' });
        return true;
      }
      const fromParam = url.searchParams.get('from');
      const toParam = url.searchParams.get('to');
      const from = fromParam ? new Date(fromParam) : new Date(isoDayStart());
      const to = toParam ? new Date(toParam) : new Date();
      if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
        sendJson(res, 400, { error: 'Invalid from/to date' });
        return true;
      }
      sendJson(res, 200, await getSalesSummary(from.toISOString(), to.toISOString()));
      return true;
    }

    // Offline queue sync: one bill per request, idempotent by id.
    if (req.method === 'PUT' && pathname.startsWith('/api/orders/')) {
      const orderId = decodeURIComponent(pathname.slice('/api/orders/'.length));
      const body = await readJsonBody(req);
      const order = body?.data;
      if (!orderId || !order || typeof order !== 'object' || order.id !== orderId) {
        sendJson(res, 400, { error: 'Order payload with matching id is required' });
        return true;
      }
      await upsertOrder(order);
      sendJson(res, 200, { ok: true, id: orderId });
      return true;
    }

    // Single-KOT upsert: one ticket per request, so two devices never wipe
    // each other's tickets the way a full-list replace would.
    if (req.method === 'PUT' && pathname.startsWith('/api/kot/tickets/')) {
      const ticketId = decodeURIComponent(pathname.slice('/api/kot/tickets/'.length));
      const body = await readJsonBody(req);
      const ticket = body?.data;
      if (!ticketId || !ticket || typeof ticket !== 'object' || ticket.id !== ticketId) {
        sendJson(res, 400, { error: 'KOT payload with matching id is required' });
        return true;
      }
      await upsertKotTicket(ticket);
      const pair = String(url.searchParams.get('pair') || '').trim().toUpperCase();
      if (pair) broadcastKot(pair, { type: 'KOT_CREATED', ticket });
      sendJson(res, 200, { ok: true, id: ticketId });
      return true;
    }

    if (req.method === 'PUT' && pathname.startsWith('/api/state/')) {
      const collection = pathname.slice('/api/state/'.length);
      const body = await readJsonBody(req);
      const data = body.data;

      if (collection === 'settings' && data && typeof data === 'object') {
        await saveSettingsRow(data);
        sendJson(res, 200, { ok: true });
        return true;
      }
      if (collection === 'categories' && Array.isArray(data)) {
        await replaceCategories(data);
        sendJson(res, 200, { ok: true });
        return true;
      }
      if (collection === 'menu' && Array.isArray(data)) {
        await replaceMenu(data);
        sendJson(res, 200, { ok: true });
        return true;
      }
      if (collection === 'orders' && Array.isArray(data)) {
        await replaceOrders(data);
        sendJson(res, 200, { ok: true });
        return true;
      }
      if (collection === 'heldOrders' && Array.isArray(data)) {
        await replaceHeldOrders(data);
        sendJson(res, 200, { ok: true });
        return true;
      }
      if (collection === 'kotTickets' && Array.isArray(data)) {
        await replaceKotTickets(data);
        const pair = String(url.searchParams.get('pair') || '').trim().toUpperCase();
        if (pair) broadcastKot(pair, { type: 'KOT_SYNC', tickets: data });
        sendJson(res, 200, { ok: true });
        return true;
      }

      sendJson(res, 400, { error: `Invalid collection or payload for "${collection}"` });
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/backup/restore') {
      if (currentUser.role !== 'owner') {
        sendJson(res, 403, { error: 'Owner permission required' });
        return true;
      }
      const payload = await readJsonBody(req);
      if (!payload || !Array.isArray(payload.menu) || !Array.isArray(payload.orders) || !payload.settings) {
        sendJson(res, 400, { error: 'Backup is missing menu, orders, or settings.' });
        return true;
      }
      await saveSettingsRow(payload.settings);
      if (Array.isArray(payload.categories)) await replaceCategories(payload.categories);
      await replaceMenu(payload.menu);
      await replaceOrders(payload.orders);
      await replaceHeldOrders(Array.isArray(payload.heldOrders) ? payload.heldOrders : []);
      if (Array.isArray(payload.kotTickets)) await replaceKotTickets(payload.kotTickets);
      sendJson(res, 200, { ok: true, data: await getBootstrapData() });
      return true;
    }

    if (req.method === 'POST' && pathname === '/api/backup/reset') {
      if (currentUser.role !== 'owner') {
        sendJson(res, 403, { error: 'Owner permission required' });
        return true;
      }
      sendJson(res, 200, { ok: true, data: await resetDatabaseToDemo() });
      return true;
    }

    if (pathname === '/api/companies' && req.method === 'GET') {
      sendJson(res, 200, { companies: await listCompanies() });
      return true;
    }

    if (pathname === '/api/companies' && req.method === 'POST') {
      if (currentUser.role !== 'owner') {
        sendJson(res, 403, { error: 'Owner permission required' });
        return true;
      }
      const body = await readJsonBody(req);
      const name = String(body.name || '').trim();
      if (!name) {
        sendJson(res, 400, { error: 'Company name is required' });
        return true;
      }
      const id = body.id ? String(body.id) : `comp_${crypto.randomBytes(4).toString('hex')}`;
      const saved = await upsertCompany({
        id,
        name,
        businessType: String(body.businessType || 'Cafe & Restaurant').trim(),
        phone: String(body.phone || '').trim(),
        address: String(body.address || '').trim(),
        logo: body.logo ? String(body.logo) : './temptlogo.JPG',
        active: body.active !== false,
      });
      sendJson(res, 200, { company: saved });
      return true;
    }

    if (pathname.startsWith('/api/companies/') && req.method === 'DELETE') {
      if (currentUser.role !== 'owner') {
        sendJson(res, 403, { error: 'Owner permission required' });
        return true;
      }
      const all = await listCompanies();
      if (all.length <= 1) {
        sendJson(res, 400, { error: 'At least one company is required' });
        return true;
      }
      await deleteCompany(pathname.slice('/api/companies/'.length));
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (pathname === '/api/users' && req.method === 'GET') {
      if (currentUser.role !== 'owner') {
        sendJson(res, 403, { error: 'Owner permission required' });
        return true;
      }
      sendJson(res, 200, { users: (await listUsers()).map(sanitizeUser) });
      return true;
    }

    if (pathname === '/api/users' && req.method === 'POST') {
      if (currentUser.role !== 'owner') {
        sendJson(res, 403, { error: 'Owner permission required' });
        return true;
      }
      const body = await readJsonBody(req);
      const id = body.id ? String(body.id) : `usr_${crypto.randomBytes(4).toString('hex')}`;
      const username = String(body.username || '').trim().toLowerCase();
      const name = String(body.name || '').trim();
      const role = ['owner', 'cashier', 'kitchen'].includes(body.role) ? body.role : 'cashier';
      const pinCode = body.pinCode ? String(body.pinCode).trim() : null;
      const active = body.active === false ? 0 : 1;

      if (!username || !name) {
        sendJson(res, 400, { error: 'Username and name are required' });
        return true;
      }

      const existing = await getUserRowById(id);
      if (!existing && !body.password) {
        sendJson(res, 400, { error: 'Password is required for new users' });
        return true;
      }

      const saved = await upsertUser({
        id,
        username,
        name,
        role,
        password: body.password ? String(body.password) : '',
        pinCode,
        active,
      });
      sendJson(res, 200, { user: sanitizeUser(saved) });
      return true;
    }

    if (pathname.startsWith('/api/users/') && req.method === 'DELETE') {
      if (currentUser.role !== 'owner') {
        sendJson(res, 403, { error: 'Owner permission required' });
        return true;
      }
      const targetId = pathname.slice('/api/users/'.length);
      if (targetId === currentUser.id) {
        sendJson(res, 400, { error: 'Cannot delete the currently signed-in account' });
        return true;
      }
      await deleteUserRow(targetId);
      sendJson(res, 200, { ok: true });
      return true;
    }

    sendJson(res, 404, { error: 'Not found' });
    return true;
  } catch (err) {
    console.error('[TemptCafe API Error]', err);
    sendJson(res, 500, { error: err?.message || 'Internal server error' });
    return true;
  }
}

export { hashPassword };
