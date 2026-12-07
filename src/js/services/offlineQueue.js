import { openDB } from 'idb';

const DB_NAME = 'temptcafe_offline_v1';
const STORE = 'pendingOrders';

let dbPromise = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'id' });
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
