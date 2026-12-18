'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Loader2, AlertTriangle, Trash2, Calendar, Users, Target } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { SESSION_STATUS_LABELS, type SessionStatus } from '@/lib/constants/conditions';
import type { InventorySessionDTO } from '@/types/asset.types';

export default function InventorySessionDetailPage() {
  const router = useRouter();
  const params = useParams();
  const sessionId = params.sessionId as string;

  const [session, setSession] = React.useState<InventorySessionDTO | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  React.useEffect(() => {
    if (!sessionId) return;
    setIsLoading(true);
    fetch(`/api/inventory-sessions/${sessionId}`, { credentials: 'include' })
      .then((res) => {
        if (!res.ok) throw new Error(res.status === 404 ? 'Session not found' : 'Failed to load session');
        return res.json();
      })
      .then((data) => {
        if (data.success) {
          setSession(data.data);
        } else {
          throw new Error(data.error || 'Failed to load session');
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, [sessionId]);

  const handleDelete = async () => {
    if (!sessionId) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/inventory-sessions/${sessionId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || 'Failed to delete session');
        setIsDeleting(false);
        return;
      }
      router.push('/inventory');
    } catch {
      alert('Failed to delete session');
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error || !session) {
    return (
      <div>
        <PageHeader title="Session Not Found" />
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <AlertTriangle className="h-12 w-12 text-red-400 mb-3" />
              <p className="text-sm text-slate-600">{error || 'Session not found'}</p>
              <Link href="/inventory">
                <Button variant="outline" className="mt-4">Back to Sessions</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const progress = session.targetAssetCount > 0
    ? (session.collectedCount / session.targetAssetCount) * 100
    : 0;

  return (
    <div>
      <PageHeader
        title={session.name}
        description={`${session.branchName} • ${session.year}`}
      >
        <div className="flex items-center gap-2">
          <Link href="/inventory">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
          </Link>
          {!session.isLocked && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete Session</AlertDialogTitle>
                  <AlertDialogDescription>
                    Are you sure you want to delete this inventory session? This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDelete} disabled={isDeleting}>
                    {isDeleting ? 'Deleting...' : 'Delete'}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </PageHeader>

      <div className="space-y-6">
        {/* Status Overview */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-blue-100">
                  <Target className="h-5 w-5 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-500">Progress</p>
                  <p className="text-xl font-bold text-slate-900">
                    {session.collectedCount} / {session.targetAssetCount}
                  </p>
                  {session.targetAssetCount > 0 && (
                    <div className="mt-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 transition-all"
                        style={{ width: `${Math.min(100, progress)}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-green-100">
                  <Calendar className="h-5 w-5 text-green-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-500">Start Date</p>
                  <p className="text-xl font-bold text-slate-900">
                    {new Date(session.startDate).toLocaleDateString()}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-purple-100">
                  <Users className="h-5 w-5 text-purple-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-500">Technicians</p>
                  <p className="text-xl font-bold text-slate-900">
                    {session.assignedTechnicianIds.length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Session Details */}
        <Card>
          <CardContent className="p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Session Details</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <DetailField label="Branch" value={session.branchName} />
              <DetailField label="Year" value={session.year.toString()} />
              <DetailField
                label="Status"
                value={
                  <div className="flex items-center gap-2">
                    <SessionStatusBadge status={session.status} />
                    {session.isLocked && <Badge variant="muted">Locked</Badge>}
                  </div>
                }
              />
              <DetailField label="Created" value={new Date(session.createdAt).toLocaleDateString()} />
              {session.endDate && (
                <DetailField label="End Date" value={new Date(session.endDate).toLocaleDateString()} />
              )}
              {session.notes && (
                <DetailField label="Notes" value={session.notes} className="sm:col-span-2" />
              )}
            </dl>
          </CardContent>
        </Card>

        {/* Assets in this session */}
        <Card>
          <CardContent className="p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Assets Collected</h2>
            <p className="text-sm text-slate-500">
              {session.collectedCount > 0
                ? `${session.collectedCount} asset${session.collectedCount !== 1 ? 's' : ''} collected in this session`
                : 'No assets collected yet'}
            </p>
            <Link href={`/assets?inventorySessionId=${sessionId}`}>
              <Button variant="outline" size="sm" className="mt-3">
                View Assets
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function DetailField({
  label,
  value,
  className,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-xs font-medium text-slate-500 mb-1">{label}</dt>
      <dd className="text-sm text-slate-900">{value}</dd>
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
