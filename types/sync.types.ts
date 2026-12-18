/**
 * Client-side pending operation stored in IndexedDB
 */
export interface PendingOperation {
  operationId: string;          // UUID v4 — idempotency key
  clientId: string;             // Browser/device identifier
  type: 'create_asset' | 'update_asset';
  payload: Record<string, unknown>;
  status: 'pending' | 'syncing' | 'synced' | 'conflict' | 'failed';
  createdAt: number;            // Unix timestamp (ms)
  lastAttemptAt: number | null;
  retryCount: number;
  errorMessage: string | null;
  resultAssetId: string | null;
}

/**
 * Server-side sync operation document (idempotency tracker)
 */
export interface SyncOperationDocument {
  _id: import('mongodb').ObjectId;
  operationId: string;
  clientId: string;
  userId: import('mongodb').ObjectId;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'conflict';
  operationType: 'create_asset' | 'update_asset';
  payload: Record<string, unknown>;
  resultResourceId: import('mongodb').ObjectId | null;
  conflictDetails: Record<string, unknown> | null;
  submittedAt: Date;
  processedAt: Date | null;
  error: string | null;
}

/**
 * Response from /api/sync/submit
 */
export interface SyncSubmitResponse {
  operationId: string;
  status: 'completed' | 'conflict' | 'failed';
  assetId?: string;
  conflictDetails?: {
    serverVersion: Record<string, unknown>;
    clientVersion: Record<string, unknown>;
    conflictFields: string[];
  };
  error?: string;
}

/**
 * Overall sync status reported to the UI
 */
export interface SyncStatus {
  isOnline: boolean;
  pendingCount: number;
  syncingCount: number;
  conflictCount: number;
  failedCount: number;
  lastSyncAt: number | null;
  isSyncing: boolean;
}

/**
 * Cached IndexedDB stores layout
 */
export interface IndexedDBSchema {
  pendingOps: PendingOperation;
  session: {
    key: 'current';
    value: {
      token: string;
      user: import('./user.types').UserDTO;
      cachedAt: number;
      expiresAt: number;
    };
  };
}
