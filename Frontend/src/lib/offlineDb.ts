import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type { OfflineQueueItem, OfflineTransactionPayload } from '../types/api';

interface WeddingBudgetDb extends DBSchema {
  offlineQueue: {
    key: string;
    value: OfflineQueueItem;
    indexes: { 'by-created': string };
  };
  apiCache: {
    key: string;
    value: {
      key: string;
      data: unknown;
      updatedAt: string;
    };
  };
}

const DB_NAME = 'wedding-budget-pwa-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<WeddingBudgetDb>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<WeddingBudgetDb>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('offlineQueue')) {
          const store = db.createObjectStore('offlineQueue', { keyPath: 'id' });
          store.createIndex('by-created', 'createdAt');
        }
        if (!db.objectStoreNames.contains('apiCache')) {
          db.createObjectStore('apiCache', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function enqueueOfflineTransaction(
  payload: OfflineTransactionPayload,
  meta?: { categoryName?: string | null; fundSourceName?: string | null },
): Promise<OfflineQueueItem> {
  const db = await getDb();
  const item: OfflineQueueItem = {
    id: payload.clientOfflineId,
    payload,
    categoryName: meta?.categoryName ?? null,
    fundSourceName: meta?.fundSourceName ?? null,
    createdAt: new Date().toISOString(),
    status: 'pending',
  };
  await db.put('offlineQueue', item);
  return item;
}

export async function getOfflineQueue(): Promise<OfflineQueueItem[]> {
  const db = await getDb();
  return db.getAllFromIndex('offlineQueue', 'by-created');
}

export async function removeOfflineQueueItem(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('offlineQueue', id);
}

export async function markOfflineQueueItemFailed(id: string, error: string): Promise<void> {
  const db = await getDb();
  const item = await db.get('offlineQueue', id);
  if (item) {
    item.status = 'failed';
    item.error = error;
    await db.put('offlineQueue', item);
  }
}

export async function clearOfflineQueue(): Promise<void> {
  const db = await getDb();
  await db.clear('offlineQueue');
}

export async function setCachedData<T>(key: string, data: T): Promise<void> {
  const db = await getDb();
  await db.put('apiCache', {
    key,
    data,
    updatedAt: new Date().toISOString(),
  });
}

export async function getCachedData<T>(key: string): Promise<T | null> {
  const db = await getDb();
  const entry = await db.get('apiCache', key);
  return entry ? (entry.data as T) : null;
}

export async function clearAllLocalCache(): Promise<void> {
  const db = await getDb();
  await db.clear('apiCache');
}
