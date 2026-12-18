'use client';

import * as React from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Plus, ClipboardList, Loader2, Calendar, Users } from 'lucide-react';
import { SESSION_STATUS_LABELS, type SessionStatus } from '@/lib/constants/conditions';
import type { InventorySessionDTO } from '@/types/asset.types';

export default function InventorySessionsPage() {
  const [sessions, setSessions] = React.useState<InventorySessionDTO[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setIsLoading(true);
    fetch('/api/inventory-sessions?limit=100', { credentials: 'include' })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch sessions');
        return res.json();
      })
      .then((data) => {
        if (data.success) {
          setSessions(data.data);
        } else {
          throw new Error(data.error || 'Failed to fetch sessions');
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <div>
      <PageHeader
        title="Inventory Sessions"
        description="Track annual inventory collection progress by branch"
      >
        <Link href="/inventory/new">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            New Session
          </Button>
        </Link>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          {error && (
            <div className="p-6 text-center text-sm text-red-600">
              Error loading sessions: {error}
            </div>
          )}

          {isLoading && (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
            </div>
          )}

          {!isLoading && !error && sessions.length === 0 && (
            <EmptyState
              icon={<ClipboardList className="h-12 w-12" />}
              title="No inventory sessions"
              description="Create an inventory session to track collection progress for a branch"
              action={
                <Link href="/inventory/new">
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create First Session
                  </Button>
                </Link>
              }
            />
          )}

          {!isLoading && !error && sessions.length > 0 && (
            <div className="divide-y divide-slate-100">
              {sessions.map((session) => (
                <Link
                  key={session.id}
                  href={`/inventory/${session.id}`}
                  className="block p-4 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-sm font-semibold text-slate-900 truncate">
                          {session.name}
                        </h3>
                        <SessionStatusBadge status={session.status} />
                        {session.isLocked && (
                          <Badge variant="muted">Locked</Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mb-2">{session.branchName} • {session.year}</p>
                      <div className="flex items-center gap-4 text-xs text-slate-600">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {new Date(session.startDate).toLocaleDateString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {session.assignedTechnicianIds.length} technician{session.assignedTechnicianIds.length !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-2xl font-bold text-slate-900">
                        {session.collectedCount}
                      </div>
                      <div className="text-xs text-slate-500">
                        of {session.targetAssetCount} target
                      </div>
                      {session.targetAssetCount > 0 && (
                        <div className="mt-1 w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 transition-all"
                            style={{
                              width: `${Math.min(100, (session.collectedCount / session.targetAssetCount) * 100)}%`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SessionStatusBadge({ status }: { status: SessionStatus }) {
  const variantMap: Record<SessionStatus, 'default' | 'warning' | 'success' | 'muted'> = {
    planned: 'muted',
    in_progress: 'warning',
    completed: 'success',
    cancelled: 'muted',
  };

  return (
    <Badge variant={variantMap[status]}>
      {SESSION_STATUS_LABELS[status]}
    </Badge>
  );
}
