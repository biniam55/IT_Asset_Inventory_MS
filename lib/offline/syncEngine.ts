import {
  getAllPendingOps,
  countPendingOps,
  cleanupSyncedOps,
} from './db';
import {
  markSyncing,
  markSynced,
  markFailed,
  markConflict,
  getBackoffDelay,
  shouldRetry,
} from './queue';
import type { PendingOperation } from '@/types/sync.types';
import type { SyncStatus } from '@/types/sync.types';

type SyncEventType =
  | 'sync:started'
  | 'sync:completed'
  | 'sync:op:success'
  | 'sync:op:failed'
  | 'sync:op:conflict'
  | 'sync:status';

type SyncEventHandler = (event: { type: SyncEventType; data?: unknown }) => void;

class SyncEngine {
  private isSyncing = false;
  private lastSyncAt: number | null = null;
  private listeners: SyncEventHandler[] = [];
  private retryTimers = new Map<string, ReturnType<typeof setTimeout>>();

  /**
   * Subscribe to sync events for UI updates.
   */
  subscribe(handler: SyncEventHandler): () => void {
    this.listeners.push(handler);
    return () => {
      this.listeners = this.listeners.filter((h) => h !== handler);
    };
  }

  private emit(type: SyncEventType, data?: unknown) {
    for (const handler of this.listeners) {
      try {
        handler({ type, data });
      } catch (err) {
        console.error('[SyncEngine] Listener error:', err);
      }
    }
  }

  /**
   * Get current sync status summary.
   */
  async getStatus(): Promise<SyncStatus> {
    const [pending, syncing, conflict, failed] = await Promise.all([
      countPendingOps('pending'),
      countPendingOps('syncing'),
      countPendingOps('conflict'),
      countPendingOps('failed'),
    ]);

    return {
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : false,
      pendingCount: pending,
      syncingCount: syncing,
      conflictCount: conflict,
      failedCount: failed,
      lastSyncAt: this.lastSyncAt,
      isSyncing: this.isSyncing,
    };
  }

  /**
   * Start syncing all pending operations.
   * Idempotent — if already syncing, does nothing.
   */
  async startSync(): Promise<void> {
    if (this.isSyncing) {
      console.log('[SyncEngine] Already syncing — skipping');
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      console.log('[SyncEngine] Offline — skipping sync');
      return;
    }

    this.isSyncing = true;
    this.emit('sync:started');
    console.log('[SyncEngine] Starting sync...');

    try {
      // Get all ops that need processing: pending + failed (with retry eligibility)
      const [pendingOps, failedOps] = await Promise.all([
        getAllPendingOps('pending'),
        getAllPendingOps('failed'),
      ]);

      // Include failed ops that are eligible for retry
      const eligibleFailed = failedOps.filter(shouldRetry);
      const opsToProcess = [...pendingOps, ...eligibleFailed];

      if (opsToProcess.length === 0) {
        console.log('[SyncEngine] Nothing to sync');
        this.lastSyncAt = Date.now();
        return;
      }

      console.log(`[SyncEngine] Processing ${opsToProcess.length} operations`);

      // Sort by createdAt ascending — process oldest first
      opsToProcess.sort((a, b) => a.createdAt - b.createdAt);

      // Process each operation sequentially to avoid race conditions
      for (const op of opsToProcess) {
        await this.processOperation(op);
      }

      this.lastSyncAt = Date.now();
      this.emit('sync:completed');

      // Clean up synced ops older than 90 days
      const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;
      await cleanupSyncedOps(ninetyDaysAgo);

      // Emit updated status
      const status = await this.getStatus();
      this.emit('sync:status', status);
    } catch (error) {
      console.error('[SyncEngine] Sync error:', error);
    } finally {
      this.isSyncing = false;
    }
  }

  /**
   * Process a single pending operation.
   */
  private async processOperation(op: PendingOperation): Promise<void> {
    console.log(`[SyncEngine] Processing op: ${op.operationId} (${op.type})`);

    // Cancel any existing retry timer for this op
    const existingTimer = this.retryTimers.get(op.operationId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.retryTimers.delete(op.operationId);
    }

    await markSyncing(op.operationId);

    try {
      const response = await fetch('/api/sync/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          operationId: op.operationId,
          clientId: op.clientId,
          type: op.type,
          payload: op.payload,
        }),
      });

      // Network failures (5xx, offline) — mark for retry
      if (response.status >= 500) {
        const errorText = await response.text().catch(() => 'Server error');
        await markFailed(op.operationId, `Server error: ${errorText}`);
        this.scheduleRetry(op);
        this.emit('sync:op:failed', { operationId: op.operationId, error: errorText });
        return;
      }

      const data = await response.json();

      // ── Success ──────────────────────────────────────────────────────
      if (data.status === 'completed' && data.assetId) {
        await markSynced(op.operationId, data.assetId);
        this.emit('sync:op:success', { operationId: op.operationId, assetId: data.assetId });
        console.log(`[SyncEngine] ✓ Synced: ${op.operationId} → asset ${data.assetId}`);
        return;
      }

      // ── Conflict ─────────────────────────────────────────────────────
      if (data.status === 'conflict') {
        await markConflict(
          op.operationId,
          JSON.stringify(data.conflictDetails || {})
        );
        this.emit('sync:op:conflict', { operationId: op.operationId, conflictDetails: data.conflictDetails });
        console.warn(`[SyncEngine] ✗ Conflict: ${op.operationId}`);
        return;
      }

      // ── Validation failure (4xx) — no retry ──────────────────────────
      if (response.status >= 400 && response.status < 500) {
        const error = data.error || 'Validation error';
        await markFailed(op.operationId, error);
        // No retry for client-side validation failures
        this.emit('sync:op:failed', { operationId: op.operationId, error });
        console.error(`[SyncEngine] ✗ Validation failed (no retry): ${op.operationId}`);
        return;
      }

      // ── Unknown response ─────────────────────────────────────────────
      await markFailed(op.operationId, 'Unexpected response from server');
      this.emit('sync:op:failed', { operationId: op.operationId, error: 'Unexpected response' });
    } catch (error) {
      // Network error (fetch threw) — mark failed and schedule retry
      const message = error instanceof Error ? error.message : 'Network error';
      await markFailed(op.operationId, message);
      this.scheduleRetry(op);
      this.emit('sync:op:failed', { operationId: op.operationId, error: message });
      console.warn(`[SyncEngine] Network error on ${op.operationId}: ${message}`);
    }
  }

  /**
   * Schedule an automatic retry with exponential backoff.
   */
  private scheduleRetry(op: PendingOperation): void {
    if (!shouldRetry(op)) {
      console.warn(`[SyncEngine] Max retries reached for ${op.operationId}`);
      return;
    }

    const delay = getBackoffDelay(op.retryCount);
    console.log(`[SyncEngine] Scheduling retry for ${op.operationId} in ${delay}ms`);

    const timer = setTimeout(() => {
      this.retryTimers.delete(op.operationId);
      this.startSync();
    }, delay);

    this.retryTimers.set(op.operationId, timer);
  }

  /**
   * Cancel all pending retry timers (cleanup).
   */
  cancelAllRetries(): void {
    for (const timer of this.retryTimers.values()) {
      clearTimeout(timer);
    }
    this.retryTimers.clear();
    console.log('[SyncEngine] Cancelled all retry timers');
  }
}

// Singleton — shared across the app in browser context
let engineInstance: SyncEngine | null = null;

export function getSyncEngine(): SyncEngine {
  if (!engineInstance) {
    engineInstance = new SyncEngine();
  }
  return engineInstance;
}
