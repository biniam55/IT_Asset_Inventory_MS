import { openDB, type IDBPDatabase } from 'idb';
import type { PendingOperation } from '@/types/sync.types';

const DB_NAME = 'iam_offline';
const DB_VERSION = 1;

export interface IAMDatabase {
  pendingOps: {
    key: string; // operationId
    value: PendingOperation;
    indexes: {
      status: string;
      createdAt: number;
      type: string;
    };
  };
  session: {
    key: 'current';
    value: {
      token: string;
      user: {
        id: string;
        fullName: string;
        email: string;
        role: string;
        primaryBranchId: string | null;
        authorizedBranchIds: string[];
      };
      cachedAt: number;
      expiresAt: number;
    };
  };
}

let dbInstance: IDBPDatabase<IAMDatabase> | null = null;

/**
 * Open IndexedDB connection (singleton pattern).
 * Creates stores and indexes on first run or version upgrade.
 */
export async function getDB(): Promise<IDBPDatabase<IAMDatabase>> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB<IAMDatabase>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion, newVersion, transaction) {
      console.log(`[IndexedDB] Upgrading from v${oldVersion} to v${newVersion}`);

      // ── pendingOps store ─────────────────────────────────────────────
      if (!db.objectStoreNames.contains('pendingOps')) {
        const opsStore = db.createObjectStore('pendingOps', { keyPath: 'operationId' });
        opsStore.createIndex('status', 'status', { unique: false });
        opsStore.createIndex('createdAt', 'createdAt', { unique: false });
        opsStore.createIndex('type', 'type', { unique: false });
        console.log('[IndexedDB] Created pendingOps store with indexes');
      }

      // ── session store ────────────────────────────────────────────────
      if (!db.objectStoreNames.contains('session')) {
        db.createObjectStore('session', { keyPath: 'key' });
        console.log('[IndexedDB] Created session store');
      }
    },
    blocked() {
      console.warn('[IndexedDB] Database upgrade blocked by another tab');
    },
    blocking() {
      console.warn('[IndexedDB] This tab is blocking database upgrade in another tab');
    },
  });

  return dbInstance;
}

/**
 * Close IndexedDB connection (useful for testing or cleanup).
 */
export function closeDB(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    console.log('[IndexedDB] Connection closed');
  }
}

// ─── Pending Operations API ───────────────────────────────────────────────────

/**
 * Add a pending operation to the queue.
 */
export async function addPendingOp(op: PendingOperation): Promise<void> {
  const db = await getDB();
  await db.add('pendingOps', op);
  console.log(`[IndexedDB] Added pending op: ${op.operationId} (${op.type})`);
}

/**
 * Update an existing pending operation.
 */
export async function updatePendingOp(operationId: string, updates: Partial<PendingOperation>): Promise<void> {
  const db = await getDB();
  const existing = await db.get('pendingOps', operationId);
  if (!existing) {
    throw new Error(`Operation ${operationId} not found`);
  }
  const updated = { ...existing, ...updates };
  await db.put('pendingOps', updated);
  console.log(`[IndexedDB] Updated pending op: ${operationId}`);
}

/**
 * Delete a pending operation.
 */
export async function deletePendingOp(operationId: string): Promise<void> {
  const db = await getDB();
  await db.delete('pendingOps', operationId);
  console.log(`[IndexedDB] Deleted pending op: ${operationId}`);
}

/**
 * Get a single pending operation by ID.
 */
export async function getPendingOp(operationId: string): Promise<PendingOperation | undefined> {
  const db = await getDB();
  return db.get('pendingOps', operationId);
}

/**
 * Get all pending operations, optionally filtered by status.
 */
export async function getAllPendingOps(status?: PendingOperation['status']): Promise<PendingOperation[]> {
  const db = await getDB();
  if (status) {
    return db.getAllFromIndex('pendingOps', 'status', status);
  }
  return db.getAll('pendingOps');
}

/**
 * Get count of operations by status.
 */
export async function countPendingOps(status?: PendingOperation['status']): Promise<number> {
  const db = await getDB();
  if (status) {
    return db.countFromIndex('pendingOps', 'status', status);
  }
  return db.count('pendingOps');
}

/**
 * Delete all synced operations older than a given timestamp.
 * Used for cleanup — synced ops don't need to be kept forever.
 */
export async function cleanupSyncedOps(olderThanMs: number): Promise<number> {
  const db = await getDB();
  const allOps = await db.getAll('pendingOps');
  const toDelete = allOps.filter(
    (op) => op.status === 'synced' && op.createdAt < olderThanMs
  );

  for (const op of toDelete) {
    await db.delete('pendingOps', op.operationId);
  }

  console.log(`[IndexedDB] Cleaned up ${toDelete.length} synced operations`);
  return toDelete.length;
}

// ─── Session Cache API ────────────────────────────────────────────────────────

/**
 * Save session to IndexedDB (for offline token persistence).
 */
export async function saveSession(session: IAMDatabase['session']['value']): Promise<void> {
  const db = await getDB();
  await db.put('session', { key: 'current', ...session });
  console.log('[IndexedDB] Saved session cache');
}

/**
 * Get cached session from IndexedDB.
 */
export async function getSession(): Promise<IAMDatabase['session']['value'] | undefined> {
  const db = await getDB();
  const record = await db.get('session', 'current');
  if (!record) return undefined;
  const { key, ...session } = record;
  return session as IAMDatabase['session']['value'];
}

/**
 * Clear cached session (logout).
 */
export async function clearSession(): Promise<void> {
  const db = await getDB();
  await db.delete('session', 'current');
  console.log('[IndexedDB] Cleared session cache');
}

// ─── Migration utilities ──────────────────────────────────────────────────────

/**
 * Check if IndexedDB is supported in the current environment.
 */
export function isIndexedDBSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'indexedDB' in window && window.indexedDB !== null;
}

/**
 * Delete the entire IndexedDB database (for testing or reset).
 */
export async function deleteDatabase(): Promise<void> {
  closeDB();
  if (typeof window !== 'undefined' && window.indexedDB) {
    await window.indexedDB.deleteDatabase(DB_NAME);
    console.log('[IndexedDB] Database deleted');
  }
}
