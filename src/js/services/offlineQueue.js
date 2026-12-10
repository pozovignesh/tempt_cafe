import { openDB } from 'idb';

const DB_NAME = 'temptcafe_offline_v1';
const STORE = 'pendingOrders';
const KOT_STORE = 'pendingKots';

let dbPromise = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 2, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(KOT_STORE)) {
          db.createObjectStore(KOT_STORE, { keyPath: 'id' });
        }
      },
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

/** Queue one completed bill for the server (idempotent — key is the bill id). */
export async function addPendingOrder(order) {
  const db = await getDb();
  await db.put(STORE, order);
}

/** Queue one KOT ticket for the server (idempotent — key is the ticket id). */
export async function addPendingKot(ticket) {
  const db = await getDb();
  await db.put(KOT_STORE, ticket);
}

export async function listPendingKots() {
  try {
    const db = await getDb();
    return await db.getAll(KOT_STORE);
  } catch {
    return [];
  }
}

export async function deletePendingKot(id) {
  const db = await getDb();
  await db.delete(KOT_STORE, id);
}

export async function countPendingKots() {
  try {
    const db = await getDb();
    return await db.count(KOT_STORE);
  } catch {
    return 0;
  }
}

export async function listPendingOrders() {
  try {
    const db = await getDb();
    return await db.getAll(STORE);
  } catch {
    return [];
  }
}

export async function deletePendingOrder(id) {
  const db = await getDb();
  await db.delete(STORE, id);
}

export async function countPendingOrders() {
  try {
    const db = await getDb();
    return await db.count(STORE);
  } catch {
    return 0;
  }
}
