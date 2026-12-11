import { posApi } from './api.js';
import {
  addPendingKot,
  addPendingOrder,
  countPendingKots,
  countPendingOrders,
  deletePendingKot,
  deletePendingOrder,
  listPendingKots,
  listPendingOrders,
} from './offlineQueue.js';

const RETRY_MIN_MS = 3000;
const RETRY_MAX_MS = 60000;

const listeners = new Set();
// PosContext registers a getter for the current KOT list. It is only used when
// the hosted server is an older build without the single-ticket endpoint.
let kotListProvider = null;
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
  const pending = (await countPendingOrders()) + (await countPendingKots());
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

/** Push every queued bill and KOT ticket to the server, one idempotent PUT each. */
/** Register the live KOT list getter (returns the current merged tickets). */
export function setKotListProvider(provider) {
  kotListProvider = typeof provider === 'function' ? provider : null;
}

export async function flushQueue() {
  if (flushing) return 0;
  if (!status.online) {
    setStatus({ state: 'offline' });
    return 0;
  }

  flushing = true;
  let synced = 0;
  try {
    const pendingOrders = await listPendingOrders();
    const pendingKots = await listPendingKots();
    const total = pendingOrders.length + pendingKots.length;
    if (total === 0) {
      setStatus({ state: 'synced', pending: 0 });
      clearRetry();
      retryDelay = RETRY_MIN_MS;
      return 0;
    }

    setStatus({ state: 'syncing', pending: total, error: '' });

    let failed = false;
    for (const order of pendingOrders) {
      if (failed) break;
      try {
        await posApi.saveOrder(order);
        await deletePendingOrder(order.id);
        synced += 1;
      } catch (err) {
        failed = true;
        setStatus({ error: err?.message || 'Sync failed' });
      }
    }
    if (!failed) {
      for (const ticket of pendingKots) {
        if (failed) break;
        try {
          await posApi.saveKotTicket(ticket);
          await deletePendingKot(ticket.id);
          synced += 1;
        } catch (err) {
          if (err?.needsKotListSave) {
            // Old server: push the whole list once, then clear every queued KOT.
            const list = kotListProvider ? kotListProvider() : null;
            try {
              if (!Array.isArray(list) || list.length === 0) throw err;
              await posApi.saveKotList(list);
              for (const queued of pendingKots) await deletePendingKot(queued.id);
              synced += pendingKots.length;
              break;
            } catch (listErr) {
              failed = true;
              setStatus({ error: listErr?.message || 'Sync failed' });
              break;
            }
          }
          failed = true;
          setStatus({ error: err?.message || 'Sync failed' });
        }
      }
    }

    const remaining = (await countPendingOrders()) + (await countPendingKots());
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

/** Queue one KOT ticket locally and try to push it to the cloud right away. */
export async function queueKot(ticket) {
  if (!ticket?.id) return;
  try {
    await addPendingKot(ticket);
  } catch {
    // IndexedDB unavailable — the ticket still lives in the local app state.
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
