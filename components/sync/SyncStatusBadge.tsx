import { Badge } from '@/components/ui/badge';
import { Cloud, AlertCircle } from 'lucide-react';

interface SyncStatusBadgeProps {
  operationId?: string;
  status?: 'pending' | 'syncing' | 'synced' | 'conflict' | 'failed';
}

/**
 * Shows sync status for a resource that was created/updated offline.
 * Rendered alongside other badges on asset cards.
 */
export function SyncStatusBadge({ operationId, status }: SyncStatusBadgeProps) {
  if (!operationId || !status || status === 'synced') {
    return null;
  }

  if (status === 'pending' || status === 'syncing') {
    return (
      <Badge variant="warning" className="gap-1">
        <Cloud className="h-3 w-3" />
        {status === 'syncing' ? 'Syncing…' : 'Pending sync'}
      </Badge>
    );
  }

  if (status === 'conflict') {
    return (
      <Badge variant="destructive" className="gap-1">
        <AlertCircle className="h-3 w-3" />
        Conflict
      </Badge>
    );
  }

  if (status === 'failed') {
    return (
      <Badge variant="destructive" className="gap-1">
        <AlertCircle className="h-3 w-3" />
        Sync failed
      </Badge>
    );
  }

  return null;
}
