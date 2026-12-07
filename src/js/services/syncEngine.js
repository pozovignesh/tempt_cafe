import { posApi } from './api.js';
import {
  addPendingOrder,
  countPendingOrders,
  deletePendingOrder,
  listPendingOrders,
} from './offlineQueue.js';

const RETRY_MIN_MS = 3000;
const RETRY_MAX_MS = 60000;

const listeners = new Set();
let retryDelay = RETRY_MIN_MS;
let retryTimer = null;
let started = false;
let flushing = false;

let status = {
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  pending: 0,
  state: 'idle', // idle | syncing | synced | pending | offline
  lastSyncAt: null,
  error: '',
};

function emit() {
  const snapshot = { ...status };
  for (const listener of listeners) {
    try {
      listener(snapshot);
    } catch {
      // Ignore listener errors
    }
  }
}

function setStatus(patch) {
  status = { ...status, ...patch };
  emit();
}

async function refreshPending() {
  const pending = await countPendingOrders();
  setStatus({ pending });
  return pending;
}

function clearRetry() {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

function scheduleRetry() {
  clearRetry();
  const delay = retryDelay;
  retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS);
  retryTimer = setTimeout(() => {
    void flushQueue();
  }, delay);
}

/** Push every queued bill to the server, one idempotent PUT per bill. */
export async function flushQueue() {
  if (flushing) return 0;
  if (!status.online) {
    setStatus({ state: 'offline' });
    return 0;
  }

  flushing = true;
  let synced = 0;
  try {
    const pending = await listPendingOrders();
    if (pending.length === 0) {
      setStatus({ state: 'synced', pending: 0 });
      clearRetry();
      retryDelay = RETRY_MIN_MS;
      return 0;
    }

    setStatus({ state: 'syncing', pending: pending.length, error: '' });

    for (const order of pending) {
      try {
        await posApi.saveOrder(order);
        await deletePendingOrder(order.id);
        synced += 1;
      } catch (err) {
        setStatus({ error: err?.message || 'Sync failed' });
        break;
      }
    }

    const remaining = await countPendingOrders();
    if (remaining === 0) {
      setStatus({ state: 'synced', pending: 0, lastSyncAt: new Date().toISOString() });
      clearRetry();
      retryDelay = RETRY_MIN_MS;
    } else {
      setStatus({ state: 'pending', pending: remaining });
      scheduleRetry();
    }
    return synced;
  } catch (err) {
    setStatus({ state: status.online ? 'pending' : 'offline', error: err?.message || '' });
    scheduleRetry();
    return synced;
  } finally {
    flushing = false;
  }
}

/** Queue a bill locally and try to push it right away. */
export async function queueOrder(order) {
  if (!order?.id) return;
  try {
    await addPendingOrder(order);
  } catch {
    // IndexedDB unavailable — the bill still lives in the local app state.
  }
  await refreshPending();
  if (status.online) void flushQueue();
}

/** Human readable label for the current sync state. */
export function syncStatusLabel(sync) {
  if (!sync) return '';
  if (!sync.online || sync.state === 'offline') {
    return sync.pending > 0 ? `Offline · ${sync.pending} queued` : 'Offline';
  }
  if (sync.pending > 0) {
    return sync.state === 'syncing' ? `Syncing ${sync.pending}…` : `${sync.pending} queued`;
  }
  return sync.state === 'syncing' ? 'Syncing…' : 'Synced';
}

export function getSyncStatus() {
  return { ...status };
}

export function subscribeSync(listener) {
  listeners.add(listener);
  listener({ ...status });
  return () => listeners.delete(listener);
}

/** Start listening for connectivity changes and flush whatever is queued. */
export function startSync() {
  if (started) return;
  started = true;

  window.addEventListener('online', () => {
    setStatus({ online: true, state: 'syncing' });
    retryDelay = RETRY_MIN_MS;
    void flushQueue();
  });

  window.addEventListener('offline', () => {
    clearRetry();
    setStatus({ online: false, state: 'offline' });
  });

  void refreshPending()
    .then(() => flushQueue())
    .catch(() => setStatus({ state: status.online ? 'pending' : 'offline' }));
}
