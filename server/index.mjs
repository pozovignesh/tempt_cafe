import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { ensureReady, handleApi } from './api.mjs';
import { PROJECT_ROOT, dbKind, dbUrl } from './db/client.mjs';

const PORT = Number(process.env.PORT) || 4000;
// Managed hosts (alwaysdata, etc.) proxy to the app, so they need 127.0.0.1.
const HOST = process.env.HOST || '0.0.0.0';
const DIST_DIR = path.join(PROJECT_ROOT, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function tryServeDist(req, res, pathname) {
  if (req.method !== 'GET' || pathname.startsWith('/api')) return false;
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) return false;

  const cleanRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const candidate = path.resolve(DIST_DIR, cleanRel);
  const insideDist = candidate.startsWith(DIST_DIR);
  const target =
    insideDist && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
      ? candidate
      : path.join(DIST_DIR, 'index.html');

  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
  return true;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  try {
    if (await handleApi(req, res)) return;
    if (tryServeDist(req, res, url.pathname)) return;
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Not found' }));
  } catch (err) {
    console.error('[TemptCafe Server Error]', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    res.end(JSON.stringify({ error: err?.message || 'Internal server error' }));
  }
});

await ensureReady();

server.listen(PORT, HOST, () => {
  console.log(`  TemptCafe API running on http://${HOST}:${PORT}/ (${dbKind}: ${dbUrl})`);
});
