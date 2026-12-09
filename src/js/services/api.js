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
  if (typeof window === 'undefined') return '';

  const { hostname, protocol } = window.location;
  const isLocal =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    protocol === 'file:' ||
    protocol === 'capacitor:' ||
    /^(10|127)\./.test(hostname) ||
    /^192\.168\./.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);

  return isLocal ? '' : HOSTED_API_BASE;
}

const API_BASE = resolveApiBase();

function apiUrl(path) {
  if (!API_BASE || !path.startsWith('/api/')) return path;
  return `${API_BASE}${path}`;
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

async function apiRequest(path, options = {}) {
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
    res = await fetch(apiUrl(path), {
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
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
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
    return apiRequest('/api/kot/tickets');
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
