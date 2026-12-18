'use client';

import * as React from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common/EmptyState';
import { ScrollText, Loader2, ChevronLeft, ChevronRight, User, Clock } from 'lucide-react';

interface AuditEntry {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  userId: string | null;
  userFullName: string | null;
  branchName: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  timestamp: string;
}

const ACTION_COLOR: Record<string, string> = {
  create:        'bg-green-100 text-green-800',
  update:        'bg-blue-100 text-blue-800',
  delete:        'bg-red-100 text-red-800',
  soft_delete:   'bg-red-100 text-red-800',
  bulk_import:   'bg-teal-100 text-teal-800',
  login:         'bg-purple-100 text-purple-800',
  login_failed:  'bg-orange-100 text-orange-800',
  logout:        'bg-slate-100 text-slate-700',
  sync_submit:   'bg-indigo-100 text-indigo-800',
  conflict_resolve: 'bg-amber-100 text-amber-800',
};

export default function AuditLogsPage() {
  const [logs, setLogs] = React.useState<AuditEntry[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalCount, setTotalCount] = React.useState(0);

  // Filters
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');
  const [action, setAction] = React.useState('');
  const [resourceType, setResourceType] = React.useState('');

  React.useEffect(() => {
    setIsLoading(true);
    const params = new URLSearchParams({ page: page.toString(), limit: '50' });
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    if (action) params.set('action', action);
    if (resourceType) params.set('resourceType', resourceType);

    fetch(`/api/audit-logs?${params.toString()}`, { credentials: 'include' })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setLogs(data.data);
          setTotalPages(data.pagination.totalPages);
          setTotalCount(data.pagination.totalCount);
        }
      })
      .finally(() => setIsLoading(false));
  }, [page, dateFrom, dateTo, action, resourceType]);

  const clearFilters = () => {
    setDateFrom('');
    setDateTo('');
    setAction('');
    setResourceType('');
    setPage(1);
  };

  return (
    <div>
      <PageHeader
        title="Audit Logs"
        description="Track all changes and actions in the system"
      />

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              placeholder="From date"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              placeholder="To date"
            />
            <Input
              value={action}
              onChange={(e) => { setAction(e.target.value); setPage(1); }}
              placeholder="Action (create, update…)"
            />
            <Input
              value={resourceType}
              onChange={(e) => { setResourceType(e.target.value); setPage(1); }}
              placeholder="Resource type (asset…)"
            />
          </div>
          {(dateFrom || dateTo || action || resourceType) && (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs text-slate-500">{totalCount} entries found</span>
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs text-blue-600 hover:text-blue-700 ml-auto"
              >
                Clear filters
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading && (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
            </div>
          )}

          {!isLoading && logs.length === 0 && (
            <EmptyState
              icon={<ScrollText className="h-12 w-12" />}
              title="No audit logs"
              description="Actions and changes will appear here"
            />
          )}

          {!isLoading && logs.length > 0 && (
            <>
              <div className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <div key={log.id} className="p-4 hover:bg-slate-50">
                    <div className="flex items-start gap-3">
                      <div className="shrink-0 mt-0.5">
                        <div className="h-7 w-7 rounded-full bg-slate-100 flex items-center justify-center">
                          <User className="h-3.5 w-3.5 text-slate-500" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          {log.action && (
                            <span className={`px-1.5 py-0.5 rounded text-xs font-semibold uppercase ${ACTION_COLOR[log.action] ?? 'bg-slate-100 text-slate-700'}`}>
                              {log.action}
                            </span>
                          )}
                          <span className="text-sm text-slate-700">
                            {log.userFullName ?? log.userId ?? 'System'}
                          </span>
                          {log.resourceType && (
                            <span className="text-xs text-slate-500">
                              on <span className="font-medium">{log.resourceType}</span>
                              {log.resourceId && <code className="ml-1 text-xs">{log.resourceId}</code>}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs text-slate-400">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {new Date(log.timestamp).toLocaleString()}
                          </span>
                          {log.branchName && <span>{log.branchName}</span>}
                        </div>

                        {/* Change diff */}
                        {(log.before || log.after) && (
                          <details className="mt-2">
                            <summary className="text-xs text-blue-600 cursor-pointer">View changes</summary>
                            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {log.before && (
                                <div className="p-2 rounded bg-red-50 border border-red-100">
                                  <p className="text-xs font-semibold text-red-700 mb-1">Before</p>
                                  <pre className="text-xs text-red-600 overflow-auto max-h-24">
                                    {JSON.stringify(log.before, null, 2)}
                                  </pre>
                                </div>
                              )}
                              {log.after && (
                                <div className="p-2 rounded bg-green-50 border border-green-100">
                                  <p className="text-xs font-semibold text-green-700 mb-1">After</p>
                                  <pre className="text-xs text-green-600 overflow-auto max-h-24">
                                    {JSON.stringify(log.after, null, 2)}
                                  </pre>
                                </div>
                              )}
                            </div>
                          </details>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {totalPages > 1 && (
                <div className="border-t border-slate-200 px-4 py-3 flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    Page {page} of {totalPages} · {totalCount} entries
                  </span>
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
