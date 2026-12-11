const AUTH_TOKEN_KEY = 'temptcafe_auth_token_v1';

// Relative by default (browser / LAN web app). The Android APK build sets
// VITE_API_BASE to the TemptCafe server URL, because the WebView is not served
// from that server. Example: VITE_API_BASE=http://192.168.1.10:4000
// Hosted backend used by the deployed website. Local/LAN runs keep the relative
// path so the dev server proxy still handles /api.
const HOSTED_API_BASE = 'https://tempt-cafe.alwaysdata.net';

function resolveApiBase() {
  const fromEnv = String(import.meta.env.VITE_API_BASE || '')
    .trim()
    .replace(/\/+$/, '');
  if (fromEnv) return fromEnv;
  // Cloud-first build: every deployed device (this PC, a LAN phone, or a phone
  // 500 km away) talks to the same hosted server, so a KOT sent anywhere shows
  // everywhere.
  // Local dev (`npm run dev`) instead uses the page's own origin, so the Vite
  // proxy reaches the local server on 127.0.0.1:4000 and the login token and
  // the data both come from that same server.
  if (import.meta.env.DEV) return '';
  return HOSTED_API_BASE;
}

const API_BASE = resolveApiBase();

function apiUrl(path, base = API_BASE) {
  if (!base || !path.startsWith('/api/')) return path;
  return `${base}${path}`;
}

export function getStoredAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage error
  }
}

async function apiRequest(path, options = {}, base = API_BASE) {
  const token = getStoredAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(apiUrl(path, base), {
      cache: 'no-store',
      ...options,
      headers,
    });
  } catch {
    const error = new Error('Cannot reach TemptCafe server. Start it with "npm run dev".');
    error.isNetworkError = true;
    throw error;
  }

  // A static host (Netlify/Vercel) answers unknown /api paths with the SPA
  // HTML page and a 200. Treat that as "API not here" so the caller can fall
  // back instead of silently dropping a KOT.
  const contentType = res.headers.get('content-type') || '';
  if (path.startsWith('/api/') && !contentType.includes('application/json')) {
    const error = new Error('TemptCafe API is not available on this host.');
    error.status = res.status === 200 ? 404 : res.status;
    error.isNotApi = true;
    throw error;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

/**
 * Cloud-first request with a same-origin fallback: if the hosted server is
 * unreachable (network error only), OR the page itself is served by the
 * hosted server, use the same-origin base so LAN/local runs keep working.
 * This keeps the counter working during a hosted outage or while the page
 * is opened from the local server.
 */
function sameOriginBase() {
  if (typeof window === 'undefined') return '';
  const { origin } = window.location;
  return origin === HOSTED_API_BASE ? '' : origin;
}

async function apiRequestWithFallback(path, options = {}) {
  // Cloud first, so a ticket sent on any device reaches every device.
  try {
    return await apiRequest(path, options, API_BASE);
  } catch (err) {
    // Use the page's own origin when the hosted API is unreachable, not
    // deployed yet (404/405), or answered by a static host (isNotApi).
    const localBase = sameOriginBase();
    const canFallback = Boolean(localBase)
      && localBase !== API_BASE
      && (err?.isNetworkError
        || err?.status === 502
        || err?.status === 503);
    if (!canFallback) throw err;
    return apiRequest(path, options, localBase);
  }
}

/** True when the server does not have this route (older deploy). */
function isMissingEndpoint(err) {
  return Boolean(err?.isNotApi) || err?.status === 404 || err?.status === 405;
}

export const authApi = {
  login(credentials) {
    return apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  },
  me() {
    return apiRequest('/api/auth/me');
  },
  listUsers() {
    return apiRequest('/api/users');
  },
  saveUser(user) {
    return apiRequest('/api/users', {
      method: 'POST',
      body: JSON.stringify(user),
    });
  },
  deleteUser(id) {
    return apiRequest(`/api/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export const companiesApi = {
  list() {
    return apiRequest('/api/companies');
  },
  save(company) {
    return apiRequest('/api/companies', {
      method: 'POST',
      body: JSON.stringify(company),
    });
  },
  remove(id) {
    return apiRequest(`/api/companies/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export function kotEventsUrl(pair, token) {
  const base = resolveApiBase();
  const path = `/api/kot/events?pair=${encodeURIComponent(pair || '')}&token=${encodeURIComponent(token || '')}`;
  return base ? `${base}${path}` : path;
}

export const posApi = {
  bootstrap() {
    return apiRequest('/api/bootstrap');
  },
  /** KOT tickets only — small payload for the live sync fallback. */
  async kotTickets() {
    try {
      return await apiRequestWithFallback('/api/kot/tickets');
    } catch (err) {
      if (!isMissingEndpoint(err)) throw err;
      // Older hosted backend without the light KOT endpoint: the bootstrap
      // payload still carries the full ticket list.
      const data = await apiRequest('/api/bootstrap');
      return {
        tickets: Array.isArray(data?.kotTickets) ? data.kotTickets : [],
        legacy: true,
      };
    }
  },
  /** One KOT upsert (new ticket or status change), idempotent by ticket id. */
  async saveKotTicket(ticket, params) {
    const query = params && Object.keys(params).length
      ? `?${new URLSearchParams(params).toString()}`
      : '';
    try {
      return await apiRequestWithFallback(`/api/kot/tickets/${encodeURIComponent(ticket.id)}${query}`, {
        method: 'PUT',
        body: JSON.stringify({ data: ticket }),
      });
    } catch (err) {
      if (!isMissingEndpoint(err)) throw err;
      // The server runs an older version: let the caller save the whole list.
      const error = new Error('KOT endpoint is missing on the server (old deploy)');
      error.needsKotListSave = true;
      error.status = err.status;
      throw error;
    }
  },
  /**
   * Full-list KOT save for servers without the single-ticket endpoint.
   * That server replaces the whole list, so merge with the copy on the server
   * first. A device with an older list must never delete a ticket that another
   * device (maybe 500 km away) just sent. Newest updatedAt wins per ticket id.
   */
  async saveKotList(tickets) {
    const local = Array.isArray(tickets) ? tickets : [];
    // If the server copy cannot be read, do not write: a blind write could
    // wipe other devices' tickets. The caller retries from the offline queue.
    const data = await apiRequest('/api/bootstrap');
    const serverList = Array.isArray(data?.kotTickets) ? data.kotTickets : [];
    const timeOf = (t) => Date.parse(t?.updatedAt || t?.createdAt || 0) || 0;
    const byId = new Map();
    for (const t of serverList) {
      if (t && typeof t.id === 'string') byId.set(t.id, t);
    }
    for (const t of local) {
      if (!t || typeof t !== 'object' || typeof t.id !== 'string') continue;
      const current = byId.get(t.id);
      if (!current || timeOf(t) >= timeOf(current)) byId.set(t.id, t);
    }
    const merged = [...byId.values()].sort((a, b) => timeOf(b) - timeOf(a));
    return apiRequest('/api/state/kotTickets', {
      method: 'PUT',
      body: JSON.stringify({ data: merged }),
    });
  },
  /** Idempotent single-bill upsert used by the offline queue. */
  saveOrder(order) {
    return apiRequest(`/api/orders/${encodeURIComponent(order.id)}`, {
      method: 'PUT',
      body: JSON.stringify({ data: order }),
    });
  },
  saveCollection(collection, data, params) {
    const query = params && Object.keys(params).length
      ? `?${new URLSearchParams(params).toString()}`
      : '';
    return apiRequest(`/api/state/${encodeURIComponent(collection)}${query}`, {
      method: 'PUT',
      body: JSON.stringify({ data }),
    });
  },
  restoreBackup(payload) {
    return apiRequest('/api/backup/restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  resetDemo() {
    return apiRequest('/api/backup/reset', {
      method: 'POST',
    });
  },
};

export const salesApi = {
  summary({ from, to } = {}) {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const query = params.toString();
    return apiRequest(`/api/sales/summary${query ? `?${query}` : ''}`);
  },
};
