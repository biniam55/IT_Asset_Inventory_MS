import { ulid } from 'ulid';

/**
 * Generate a new internal asset ID.
 * Format: ULID — 26-character, sortable, URL-safe, globally unique.
 * Example: 01ARZ3NDEKTSV4RRFFQ69G5FAV
 */
export function generateAssetId(): string {
  return ulid();
}

/**
 * Generate a UUID v4 for sync operation idempotency keys.
 * Uses the Web Crypto API available in both Node 18+ and browsers.
 */
export function generateOperationId(): string {
  return crypto.randomUUID();
}

/**
 * Generate a stable client ID for a browser/device.
 * Stored in localStorage — persists across sessions on the same device.
 */
export function getOrCreateClientId(): string {
  if (typeof window === 'undefined') return 'server';
  const key = 'iam_client_id';
  let clientId = localStorage.getItem(key);
  if (!clientId) {
    clientId = crypto.randomUUID();
    localStorage.setItem(key, clientId);
  }
  return clientId;
}
