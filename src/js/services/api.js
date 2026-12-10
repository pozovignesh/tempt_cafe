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
  // Cloud-first: every device (this PC, LAN phone, or a phone 500 km away)
  // talks to the same hosted server, so a KOT sent anywhere shows everywhere.
  // For local development against a local server, build/run with
  // VITE_API_BASE=http://localhost:4000 instead.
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
  const firstBase = API_BASE === HOSTED_API_BASE && sameOriginBase() ? sameOriginBase() : API_BASE;
  try {
    return await apiRequest(path, options, firstBase);
  } catch (err) {
    if (!err?.isNetworkError || !firstBase) throw err;
    return apiRequest(path, options, '');
  }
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
  kotTickets() {
    return apiRequestWithFallback('/api/kot/tickets');
  },
  /** One KOT upsert (new ticket or status change), idempotent by ticket id. */
  saveKotTicket(ticket, params) {
    const query = params && Object.keys(params).length
      ? `?${new URLSearchParams(params).toString()}`
      : '';
    return apiRequestWithFallback(`/api/kot/tickets/${encodeURIComponent(ticket.id)}${query}`, {
      method: 'PUT',
      body: JSON.stringify({ data: ticket }),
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
