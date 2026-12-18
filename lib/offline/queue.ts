import { addPendingOp, updatePendingOp, getPendingOp } from './db';
import { generateOperationId } from '@/lib/utils/assetId';
import { getOrCreateClientId } from '@/lib/utils/assetId';
import type { PendingOperation } from '@/types/sync.types';

/**
 * Queue an asset creation operation when offline.
 * Returns the operationId for tracking.
 */
export async function queueCreateAsset(payload: Record<string, unknown>): Promise<string> {
  const operationId = generateOperationId();
  const clientId = getOrCreateClientId();

  const op: PendingOperation = {
    operationId,
    clientId,
    type: 'create_asset',
    payload,
    status: 'pending',
    createdAt: Date.now(),
    lastAttemptAt: null,
    retryCount: 0,
    errorMessage: null,
    resultAssetId: null,
  };

  await addPendingOp(op);
  console.log(`[Queue] Queued create_asset: ${operationId}`);
  return operationId;
}

/**
 * Queue an asset update operation when offline.
 */
export async function queueUpdateAsset(
  assetId: string,
  payload: Record<string, unknown>
): Promise<string> {
  const operationId = generateOperationId();
  const clientId = getOrCreateClientId();

  const op: PendingOperation = {
    operationId,
    clientId,
    type: 'update_asset',
    payload: { ...payload, assetId },
    status: 'pending',
    createdAt: Date.now(),
    lastAttemptAt: null,
    retryCount: 0,
    errorMessage: null,
    resultAssetId: assetId,
  };

  await addPendingOp(op);
  console.log(`[Queue] Queued update_asset: ${operationId} (asset: ${assetId})`);
  return operationId;
}

/**
 * Mark an operation as syncing (in progress).
 */
export async function markSyncing(operationId: string): Promise<void> {
  await updatePendingOp(operationId, {
    status: 'syncing',
    lastAttemptAt: Date.now(),
  });
}

/**
 * Mark an operation as successfully synced.
 */
export async function markSynced(operationId: string, resultAssetId: string): Promise<void> {
  await updatePendingOp(operationId, {
    status: 'synced',
    resultAssetId,
    errorMessage: null,
  });
  console.log(`[Queue] Marked synced: ${operationId} → asset ${resultAssetId}`);
}

/**
 * Mark an operation as failed with error message.
 * Increments retry count for exponential backoff.
 */
export async function markFailed(operationId: string, error: string): Promise<void> {
  const op = await getPendingOp(operationId);
  if (!op) return;

  await updatePendingOp(operationId, {
    status: 'failed',
    errorMessage: error,
    retryCount: op.retryCount + 1,
  });
  console.warn(`[Queue] Marked failed: ${operationId} (retry ${op.retryCount + 1})`);
}

/**
 * Mark an operation as conflicted.
 */
export async function markConflict(operationId: string, conflictDetails: string): Promise<void> {
  await updatePendingOp(operationId, {
    status: 'conflict',
    errorMessage: conflictDetails,
  });
  console.warn(`[Queue] Marked conflict: ${operationId}`);
}

/**
 * Reset a failed operation back to pending for manual retry.
 */
export async function retryOperation(operationId: string): Promise<void> {
  const op = await getPendingOp(operationId);
  if (!op) {
    throw new Error(`Operation ${operationId} not found`);
  }

  await updatePendingOp(operationId, {
    status: 'pending',
    errorMessage: null,
  });
  console.log(`[Queue] Reset to pending: ${operationId}`);
}

/**
 * Calculate exponential backoff delay based on retry count.
 * Formula: min(60000, 1000 * 2^retryCount) ms
 */
export function getBackoffDelay(retryCount: number): number {
  const baseDelay = 1000; // 1 second
  const maxDelay = 60000; // 60 seconds
  const delay = baseDelay * Math.pow(2, retryCount);
  return Math.min(delay, maxDelay);
}

/**
 * Check if an operation should be retried based on retry count.
 * Max retries: 10
 */
export function shouldRetry(op: PendingOperation): boolean {
  const MAX_RETRIES = 10;
  return op.retryCount < MAX_RETRIES;
}
