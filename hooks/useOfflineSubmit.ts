'use client';

import * as React from 'react';
import { useNetworkStatus } from './useNetworkStatus';

/**
 * Hook that wraps online/offline submission logic.
 * When online: direct API call
 * When offline: queues to IndexedDB and returns pseudo-success
 */
export function useOfflineSubmit() {
  const { isOnline } = useNetworkStatus();

  const submitCreateAsset = React.useCallback(
    async (payload: Record<string, unknown>): Promise<{ success: boolean; data?: { id: string; internalAssetId: string }; error?: string }> => {
      if (isOnline) {
        // Online — direct API call
        try {
          const res = await fetch('/api/assets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload),
          });

          const json = await res.json();
          return json;
        } catch {
          return { success: false, error: 'Network error' };
        }
      } else {
        // Offline — queue to IndexedDB
        try {
          const { queueCreateAsset } = await import('@/lib/offline/queue');
          const { generateAssetId } = await import('@/lib/utils/assetId');
          
          const operationId = await queueCreateAsset(payload);
          const tempAssetId = generateAssetId();

          return {
            success: true,
            data: {
              id: tempAssetId,
              internalAssetId: tempAssetId,
            },
          };
        } catch (err) {
          return { success: false, error: 'Failed to save offline' };
        }
      }
    },
    [isOnline]
  );

  const submitUpdateAsset = React.useCallback(
    async (assetId: string, payload: Record<string, unknown>): Promise<{ success: boolean; error?: string }> => {
      if (isOnline) {
        // Online — direct API call
        try {
          const res = await fetch(`/api/assets/${assetId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload),
          });

          const json = await res.json();
          return json;
        } catch {
          return { success: false, error: 'Network error' };
        }
      } else {
        // Offline — queue to IndexedDB
        try {
          const { queueUpdateAsset } = await import('@/lib/offline/queue');
          await queueUpdateAsset(assetId, payload);

          return { success: true };
        } catch {
          return { success: false, error: 'Failed to save offline' };
        }
      }
    },
    [isOnline]
  );

  return { submitCreateAsset, submitUpdateAsset, isOnline };
}
