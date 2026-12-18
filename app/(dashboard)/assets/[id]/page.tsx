'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CategoryBadge, ConditionBadge, InventoryStatusBadge } from '@/components/assets/AssetBadges';
import { ArrowLeft, Edit, Trash2, Loader2, AlertTriangle } from 'lucide-react';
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
import type { AssetDTO } from '@/types/asset.types';
import type { ComputerDetails, MonitorDetails, PrinterDetails, ScannerDetails, CopyMachineDetails, UpsDetails } from '@/types/asset.types';

export default function AssetDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [asset, setAsset] = React.useState<AssetDTO | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  // ── Fetch asset ────────────────────────────────────────────────────────
  React.useEffect(() => {
    if (!id) return;
    setIsLoading(true);
    fetch(`/api/assets/${id}`, { credentials: 'include' })
      .then((res) => {
        if (!res.ok) throw new Error(res.status === 404 ? 'Asset not found' : 'Failed to load asset');
        return res.json();
      })
      .then((data) => {
        if (data.success) {
          setAsset(data.data);
        } else {
          throw new Error(data.error || 'Failed to load asset');
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, [id]);

  // ── Delete handler ─────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!id) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/assets/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to delete asset');
      router.push('/assets');
    } catch (err) {
      alert('Failed to delete asset');
      setIsDeleting(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error || !asset) {
    return (
      <div>
        <PageHeader title="Asset Not Found" />
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <AlertTriangle className="h-12 w-12 text-red-400 mb-3" />
              <p className="text-sm text-slate-600">{error || 'Asset not found'}</p>
              <Link href="/assets">
                <Button variant="outline" className="mt-4">Back to Assets</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={asset.internalAssetId}
        description={`${asset.manufacturer} ${asset.model}`}
      >
        <div className="flex items-center gap-2">
          <Link href="/assets">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
          </Link>
          <Link href={`/assets/${id}/edit`}>
            <Button variant="outline" size="sm">
              <Edit className="h-4 w-4 mr-1" />
              Edit
            </Button>
          </Link>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm">
                <Trash2 className="h-4 w-4 text-red-600" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Asset</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to delete this asset? This action marks it as deleted but preserves data for audit purposes.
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
        </div>
      </PageHeader>

      <div className="space-y-6">
        {/* Basic Info */}
        <Card>
          <CardContent className="p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Basic Information</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <DetailField label="Asset ID" value={asset.internalAssetId} mono />
              <DetailField label="Category" value={<CategoryBadge categoryCode={asset.categoryCode} />} />
              <DetailField label="Serial Number" value={asset.serialNumber || '—'} />
              <DetailField label="Asset Tag" value={asset.assetTag || '—'} />
              <DetailField label="Manufacturer" value={asset.manufacturer || '—'} />
              <DetailField label="Model" value={asset.model || '—'} />
              <DetailField label="Condition" value={<ConditionBadge condition={asset.condition} />} />
              <DetailField label="Inventory Status" value={<InventoryStatusBadge status={asset.inventoryStatus} />} />
            </dl>
          </CardContent>
        </Card>

        {/* Location */}
        <Card>
          <CardContent className="p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Location</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <DetailField label="Branch" value={asset.branchName} />
              <DetailField label="Department" value={asset.departmentName || '—'} />
              <DetailField label="Division" value={asset.divisionName || '—'} />
              <DetailField label="Physical Location" value={asset.physicalLocation || '—'} />
              <DetailField label="Current User" value={asset.currentUserName || '—'} className="sm:col-span-2" />
            </dl>
          </CardContent>
        </Card>

        {/* Category-specific Details */}
        <Card>
          <CardContent className="p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Technical Details</h2>
            {renderCategoryDetails(asset)}
          </CardContent>
        </Card>

        {/* Inventory Metadata */}
        <Card>
          <CardContent className="p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-4">Inventory Metadata</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <DetailField label="Inventory Date" value={new Date(asset.inventoryDate).toLocaleDateString()} />
              <DetailField label="Taken By" value={asset.inventoryTakenByName} />
              <DetailField label="Created At" value={new Date(asset.createdAt).toLocaleString()} />
              <DetailField label="Last Updated" value={new Date(asset.updatedAt).toLocaleString()} />
              {asset.remarks && <DetailField label="Remarks" value={asset.remarks} className="sm:col-span-2" />}
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ─── Helper Components ────────────────────────────────────────────────────────

function DetailField({
  label,
  value,
  mono,
  className,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-xs font-medium text-slate-500 mb-1">{label}</dt>
      <dd className={`text-sm text-slate-900 ${mono ? 'font-mono' : ''}`}>{value}</dd>
    </div>
  );
}

function renderCategoryDetails(asset: AssetDTO) {
  const details = asset.details;

  if (asset.categoryCode === 'LAPTOP' || asset.categoryCode === 'DESKTOP') {
    const computer = details as ComputerDetails;
    return (
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <DetailField label="Hostname" value={computer.hostname || '—'} />
        <DetailField label="Processor" value={computer.processor || '—'} />
        <DetailField label="RAM" value={computer.ram || '—'} />
        <DetailField label="Storage" value={computer.storage || '—'} />
        <DetailField label="Operating System" value={computer.operatingSystem || '—'} />
        <DetailField label="OS Version" value={computer.osVersion || '—'} />
        <DetailField label="IP Address" value={computer.ipAddress || '—'} />
        <DetailField label="MAC Address" value={computer.macAddress || '—'} mono />
        <DetailField label="Domain Joined" value={computer.domainJoined ? 'Yes' : 'No'} />
        {computer.domainJoined && <DetailField label="Domain Name" value={computer.domainName || '—'} />}
      </dl>
    );
  }

  if (asset.categoryCode === 'MONITOR') {
    const monitor = details as MonitorDetails;
    return (
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <DetailField label="Screen Size" value={monitor.screenSize || '—'} />
        <DetailField label="Resolution" value={monitor.resolution || '—'} />
        <DetailField label="Panel Type" value={monitor.panelType || '—'} />
        <DetailField label="Connection Type" value={monitor.connectionType || '—'} />
      </dl>
    );
  }

  if (asset.categoryCode === 'PRINTER') {
    const printer = details as PrinterDetails;
    return (
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <DetailField label="Printer Type" value={printer.printerType || '—'} />
        <DetailField label="Color Printer" value={printer.isColorPrinter ? 'Yes' : 'No'} />
        <DetailField label="Networked" value={printer.isNetworked ? 'Yes' : 'No'} />
        {printer.isNetworked && <DetailField label="IP Address" value={printer.ipAddress || '—'} />}
        <DetailField label="Toner Model" value={printer.tonerModel || '—'} />
      </dl>
    );
  }

  if (asset.categoryCode === 'SCANNER') {
    const scanner = details as ScannerDetails;
    return (
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <DetailField label="Scanner Type" value={scanner.scannerType || '—'} />
        <DetailField label="Networked" value={scanner.isNetworked ? 'Yes' : 'No'} />
        {scanner.isNetworked && <DetailField label="IP Address" value={scanner.ipAddress || '—'} />}
      </dl>
    );
  }

  if (asset.categoryCode === 'COPY_MACHINE') {
    const copier = details as CopyMachineDetails;
    return (
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <DetailField label="Multifunction" value={copier.isMFP ? 'Yes (MFP)' : 'No'} />
        <DetailField label="Color Copier" value={copier.isColorCopier ? 'Yes' : 'No'} />
        <DetailField label="Networked" value={copier.isNetworked ? 'Yes' : 'No'} />
        {copier.isNetworked && <DetailField label="IP Address" value={copier.ipAddress || '—'} />}
        <DetailField label="Toner Model" value={copier.tonerModel || '—'} />
      </dl>
    );
  }

  if (asset.categoryCode === 'UPS') {
    const ups = details as UpsDetails;
    return (
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <DetailField label="Capacity" value={ups.capacity || '—'} />
        <DetailField label="UPS Type" value={ups.upsType || '—'} />
        <DetailField label="Battery Status" value={ups.batteryStatus} />
        <DetailField label="Connected Equipment" value={ups.connectedEquipment || '—'} className="sm:col-span-2" />
      </dl>
    );
  }

  return <p className="text-sm text-slate-500">No additional details available</p>;
}
