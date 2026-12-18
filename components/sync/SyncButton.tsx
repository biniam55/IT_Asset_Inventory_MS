'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSyncStatus } from '@/hooks/useSyncStatus';
import { RefreshCw, AlertCircle, Wifi, WifiOff } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

/**
 * Sync status button for the TopBar.
 * Shows pending count, conflict count, and triggers manual sync.
 */
export function SyncButton() {
  const { status, triggerSync } = useSyncStatus();
  const [syncing, setSyncing] = React.useState(false);

  const handleSync = async () => {
    if (syncing || !status.isOnline) return;
    setSyncing(true);
    try {
      await triggerSync();
    } finally {
      setSyncing(false);
    }
  };

  const totalPending = status.pendingCount + status.syncingCount;
  const hasConflicts = status.conflictCount > 0;
  const hasFailed = status.failedCount > 0;

  // ── Offline indicator ────────────────────────────────────────────────
  if (!status.isOnline) {
    return (
      <div className="flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium text-orange-700 bg-orange-50 border border-orange-200">
        <WifiOff className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Offline</span>
        {totalPending > 0 && (
          <span className="ml-0.5 bg-orange-200 text-orange-800 rounded-full px-1.5 py-0.5 text-xs font-semibold">
            {totalPending}
          </span>
        )}
      </div>
    );
  }

  // ── Conflict badge ───────────────────────────────────────────────────
  if (hasConflicts) {
    return (
      <Link href="/sync/conflicts">
        <div className="flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 transition-colors cursor-pointer">
          <AlertCircle className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {status.conflictCount} conflict{status.conflictCount !== 1 ? 's' : ''}
          </span>
        </div>
      </Link>
    );
  }

  // ── Syncing spinner ──────────────────────────────────────────────────
  if (status.isSyncing || syncing) {
    return (
      <div className="flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        <span className="hidden sm:inline">Syncing…</span>
      </div>
    );
  }

  // ── Pending ops ──────────────────────────────────────────────────────
  if (totalPending > 0 || hasFailed) {
    return (
      <button
        type="button"
        onClick={handleSync}
        className={cn(
          'flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer',
          hasFailed
            ? 'text-red-700 bg-red-50 border-red-200 hover:bg-red-100'
            : 'text-blue-700 bg-blue-50 border-blue-200 hover:bg-blue-100'
        )}
        title={hasFailed ? `${status.failedCount} failed — click to retry` : `${totalPending} pending — click to sync`}
      >
        <RefreshCw className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">
          {hasFailed ? `${status.failedCount} failed` : `${totalPending} pending`}
        </span>
      </button>
    );
  }

  // ── All synced ───────────────────────────────────────────────────────
  return (
    <button
      type="button"
      onClick={handleSync}
      className="flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium text-slate-500 hover:text-slate-700 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
      title="Sync now"
    >
      <Wifi className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Synced</span>
    </button>
  );
}
