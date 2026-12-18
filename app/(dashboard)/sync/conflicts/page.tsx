'use client';

import * as React from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common/EmptyState';
import { CheckCircle, Loader2, AlertCircle } from 'lucide-react';
import type { PendingOperation } from '@/types/sync.types';

export default function ConflictsPage() {
  const [conflicts, setConflicts] = React.useState<PendingOperation[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    loadConflicts();
  }, []);

  async function loadConflicts() {
    setIsLoading(true);
    try {
      const { getAllPendingOps } = await import('@/lib/offline/db');
      const ops = await getAllPendingOps('conflict');
      setConflicts(ops);
    } catch {
      // IndexedDB not available
    } finally {
      setIsLoading(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (conflicts.length === 0) {
    return (
      <div>
        <PageHeader title="Sync Conflicts" description="Resolve conflicts between offline and server data" />
        <Card>
          <CardContent className="p-0">
            <EmptyState
              icon={<CheckCircle className="h-12 w-12 text-green-400" />}
              title="No conflicts"
              description="All operations synced successfully"
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Sync Conflicts"
        description={`${conflicts.length} ${conflicts.length === 1 ? 'conflict' : 'conflicts'} need resolution`}
      />

      <div className="space-y-4">
        {conflicts.map((op) => (
          <ConflictCard key={op.operationId} operation={op} onResolved={loadConflicts} />
        ))}
      </div>
    </div>
  );
}

function ConflictCard({ operation, onResolved }: { operation: PendingOperation; onResolved: () => void }) {
  const [resolving, setResolving] = React.useState(false);

  let conflictDetails: { serverVersion?: Record<string, unknown>; clientVersion?: Record<string, unknown> } = {};
  try {
    conflictDetails = operation.errorMessage ? JSON.parse(operation.errorMessage) : {};
  } catch {
    // Invalid JSON
  }

  const handleResolve = async (choice: 'server' | 'client' | 'skip') => {
    setResolving(true);
    try {
      const { deletePendingOp } = await import('@/lib/offline/db');
      
      if (choice === 'skip' || choice === 'server') {
        // User chose server version or skipped — delete the pending op
        await deletePendingOp(operation.operationId);
        onResolved();
        return;
      }

      if (choice === 'client') {
        // User chose client version — reset to pending and trigger sync
        const { retryOperation } = await import('@/lib/offline/queue');
        await retryOperation(operation.operationId);
        const { getSyncEngine } = await import('@/lib/offline/syncEngine');
        const engine = getSyncEngine();
        await engine.startSync();
        onResolved();
      }
    } catch (err) {
      alert(`Failed to resolve conflict: ${err}`);
    } finally {
      setResolving(false);
    }
  };

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start gap-4">
          <div className="shrink-0">
            <AlertCircle className="h-6 w-6 text-red-600" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              {operation.type === 'create_asset' ? 'Asset Creation Conflict' : 'Asset Update Conflict'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Operation ID: <code className="font-mono">{operation.operationId}</code>
            </p>

            {conflictDetails.serverVersion && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                  <p className="text-xs font-semibold text-slate-700 mb-2">Server Version</p>
                  <pre className="text-xs text-slate-600 overflow-auto max-h-32">
                    {JSON.stringify(conflictDetails.serverVersion, null, 2)}
                  </pre>
                </div>
                <div className="p-3 rounded-lg border border-blue-200 bg-blue-50">
                  <p className="text-xs font-semibold text-blue-700 mb-2">Your Version (Offline)</p>
                  <pre className="text-xs text-blue-600 overflow-auto max-h-32">
                    {JSON.stringify(conflictDetails.clientVersion || operation.payload, null, 2)}
                  </pre>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleResolve('server')}
                disabled={resolving}
              >
                Use Server Version
              </Button>
              <Button
                size="sm"
                onClick={() => handleResolve('client')}
                disabled={resolving}
              >
                Use My Version
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleResolve('skip')}
                disabled={resolving}
              >
                Skip
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
