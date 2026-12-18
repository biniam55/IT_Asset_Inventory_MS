'use client';

import * as React from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Loader2, RefreshCw, Trash2, CheckCircle, XCircle, Clock, AlertCircle } from 'lucide-react';
import type { PendingOperation } from '@/types/sync.types';

export default function SyncOperationsPage() {
  const [operations, setOperations] = React.useState<PendingOperation[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    loadOperations();
  }, []);

  async function loadOperations() {
    setIsLoading(true);
    try {
      const { getAllPendingOps } = await import('@/lib/offline/db');
      const ops = await getAllPendingOps();
      // Sort by createdAt descending
      ops.sort((a, b) => b.createdAt - a.createdAt);
      setOperations(ops);
    } catch {
      // IndexedDB not available
    } finally {
      setIsLoading(false);
    }
  }

  const handleRetry = async (operationId: string) => {
    try {
      const { retryOperation } = await import('@/lib/offline/queue');
      await retryOperation(operationId);
      const { getSyncEngine } = await import('@/lib/offline/syncEngine');
      const engine = getSyncEngine();
      await engine.startSync();
      loadOperations();
    } catch (err) {
      alert(`Failed to retry: ${err}`);
    }
  };

  const handleDelete = async (operationId: string) => {
    if (!confirm('Delete this operation? This action cannot be undone.')) return;
    try {
      const { deletePendingOp } = await import('@/lib/offline/db');
      await deletePendingOp(operationId);
      loadOperations();
    } catch (err) {
      alert(`Failed to delete: ${err}`);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (operations.length === 0) {
    return (
      <div>
        <PageHeader title="Sync Operations" description="View and manage pending offline operations" />
        <Card>
          <CardContent className="p-0">
            <EmptyState
              icon={<CheckCircle className="h-12 w-12 text-green-400" />}
              title="No operations"
              description="All changes have been synced"
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Sync Operations"
        description={`${operations.length} ${operations.length === 1 ? 'operation' : 'operations'}`}
      >
        <Button size="sm" onClick={loadOperations}>
          <RefreshCw className="h-4 w-4 mr-1" />
          Refresh
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          <div className="divide-y divide-slate-100">
            {operations.map((op) => (
              <div key={op.operationId} className="p-4 hover:bg-slate-50">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {op.type === 'create_asset' ? 'Create Asset' : 'Update Asset'}
                      </h3>
                      <StatusBadge status={op.status} />
                    </div>
                    <p className="text-xs text-slate-500 mb-2">
                      <code className="font-mono">{op.operationId}</code>
                    </p>
                    <p className="text-xs text-slate-600">
                      Created {new Date(op.createdAt).toLocaleString()}
                    </p>
                    {op.lastAttemptAt && (
                      <p className="text-xs text-slate-600">
                        Last attempt {new Date(op.lastAttemptAt).toLocaleString()}
                      </p>
                    )}
                    {op.retryCount > 0 && (
                      <p className="text-xs text-slate-600">
                        Retries: {op.retryCount}
                      </p>
                    )}
                    {op.errorMessage && (
                      <p className="text-xs text-red-600 mt-1">
                        Error: {op.errorMessage}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {(op.status === 'failed' || op.status === 'conflict') && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRetry(op.operationId)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(op.operationId)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatusBadge({ status }: { status: PendingOperation['status'] }) {
  const config = {
    pending: { icon: Clock, variant: 'muted' as const, label: 'Pending' },
    syncing: { icon: RefreshCw, variant: 'warning' as const, label: 'Syncing' },
    synced: { icon: CheckCircle, variant: 'success' as const, label: 'Synced' },
    conflict: { icon: AlertCircle, variant: 'destructive' as const, label: 'Conflict' },
    failed: { icon: XCircle, variant: 'destructive' as const, label: 'Failed' },
  };

  const { icon: Icon, variant, label } = config[status];

  return (
    <Badge variant={variant} className="gap-1">
      <Icon className="h-3 w-3" />
      {label}
    </Badge>
  );
}
