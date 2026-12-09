import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SECRET_FILE = path.join(DATA_DIR, '.auth-secret');
// Sessions must not expire during normal shop use: 90 days by default,
// override with AUTH_TOKEN_TTL_DAYS (e.g. 3650 for "never log in again").
const TOKEN_TTL_DAYS = Math.max(1, Number(process.env.AUTH_TOKEN_TTL_DAYS) || 90);
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * TOKEN_TTL_DAYS;

/**
 * Signing secret: AUTH_SECRET env var wins (required on Vercel — read-only FS),
 * otherwise a generated file under data/ for local development.
 */
function getSigningSecret() {
  const fromEnv = String(process.env.AUTH_SECRET || '').trim();
  if (fromEnv) return fromEnv;

  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(SECRET_FILE)) {
      return fs.readFileSync(SECRET_FILE, 'utf8').trim();
    }
    const secret = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, secret, { encoding: 'utf8', mode: 0o600 });
    return secret;
  } catch {
    // Read-only filesystem without AUTH_SECRET: fall back to a per-process secret.
    return crypto.randomBytes(32).toString('hex');
  }
}

const SIGNING_SECRET = getSigningSecret();

/** Hash a password with a random 16-byte salt using scrypt. */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/** Timing-safe verification of a plaintext password against a stored scrypt hash. */
export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

/** Issue an HMAC-SHA256 signed session token for an authenticated user. */
export function signToken(user) {
  const payload = {
    sub: user.id,
    username: user.username,
    role: user.role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

/** Verify an HMAC-SHA256 signed token and return its payload or null. */
export function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload?.sub || (payload.exp && payload.exp < Date.now())) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
