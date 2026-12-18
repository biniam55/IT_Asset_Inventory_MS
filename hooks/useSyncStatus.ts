'use client';

import * as React from 'react';
import type { SyncStatus } from '@/types/sync.types';

const DEFAULT_STATUS: SyncStatus = {
  isOnline: true,
  pendingCount: 0,
  syncingCount: 0,
  conflictCount: 0,
  failedCount: 0,
  lastSyncAt: null,
  isSyncing: false,
};

/**
 * Hook that tracks the sync engine status and exposes a trigger.
 * Lazy-loads the sync engine and IndexedDB to avoid SSR issues.
 */
export function useSyncStatus(): {
  status: SyncStatus;
  triggerSync: () => Promise<void>;
  refreshStatus: () => Promise<void>;
} {
  const [status, setStatus] = React.useState<SyncStatus>(DEFAULT_STATUS);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const engineRef = React.useRef<any>(null);

  // Lazy-load sync engine to avoid SSR errors
  const getEngine = React.useCallback(async () => {
    if (!engineRef.current) {
      const { getSyncEngine } = await import('@/lib/offline/syncEngine');
      engineRef.current = getSyncEngine();
    }
    return engineRef.current;
  }, []);

  const refreshStatus = React.useCallback(async () => {
    try {
      const engine = await getEngine();
      const s = await engine.getStatus();
      setStatus({ ...s, isOnline: navigator.onLine });
    } catch {
      // IndexedDB not available (SSR or private browsing)
    }
  }, [getEngine]);

  const triggerSync = React.useCallback(async () => {
    try {
      const engine = await getEngine();
      await engine.startSync();
      await refreshStatus();
    } catch (err) {
      console.error('[useSyncStatus] Sync error:', err);
    }
  }, [getEngine, refreshStatus]);

  // Subscribe to engine events
  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    let unsubscribe: (() => void) | null = null;

    getEngine().then((engine) => {
      unsubscribe = engine.subscribe(async ({ type }: { type: string }) => {
        if (
          type === 'sync:completed' ||
          type === 'sync:op:success' ||
          type === 'sync:op:failed' ||
          type === 'sync:op:conflict' ||
          type === 'sync:status'
        ) {
          await refreshStatus();
        }
      });
      refreshStatus();
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [getEngine, refreshStatus]);

  // Online/offline listener — auto-sync on reconnect
  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      setStatus((prev) => ({ ...prev, isOnline: true }));
      // Small delay to let network stabilize
      setTimeout(() => triggerSync(), 1500);
    };

    const handleOffline = () => {
      setStatus((prev) => ({ ...prev, isOnline: false }));
    };

    setStatus((prev) => ({ ...prev, isOnline: navigator.onLine }));
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [triggerSync]);

  // Poll status every 15s to catch external changes
  React.useEffect(() => {
    const interval = setInterval(refreshStatus, 15_000);
    return () => clearInterval(interval);
  }, [refreshStatus]);

  return { status, triggerSync, refreshStatus };
}
