'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormField, FormSection, FormRow } from '@/components/assets/forms/FormField';
import { ConditionBadge, InventoryStatusBadge } from '@/components/assets/AssetBadges';
import { ASSET_CONDITIONS, INVENTORY_STATUSES, CONDITION_LABELS, INVENTORY_STATUS_LABELS } from '@/lib/constants/conditions';
import { ArrowLeft, Loader2, AlertTriangle, CheckCircle2, AlertCircle } from 'lucide-react';
import type { AssetDTO } from '@/types/asset.types';
import type { AssetCondition, InventoryStatus } from '@/lib/constants/conditions';

export default function AssetEditPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [asset, setAsset] = React.useState<AssetDTO | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = React.useState<string | null>(null);

  // Editable fields
  const [serialNumber, setSerialNumber] = React.useState('');
  const [assetTag, setAssetTag] = React.useState('');
  const [manufacturer, setManufacturer] = React.useState('');
  const [model, setModel] = React.useState('');
  const [condition, setCondition] = React.useState<AssetCondition>('good');
  const [inventoryStatus, setInventoryStatus] = React.useState<InventoryStatus>('inventoried');
  const [currentUserName, setCurrentUserName] = React.useState('');
  const [physicalLocation, setPhysicalLocation] = React.useState('');
  const [remarks, setRemarks] = React.useState('');

  // Load asset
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
          const a: AssetDTO = data.data;
          setAsset(a);
          setSerialNumber(a.serialNumber || '');
          setAssetTag(a.assetTag || '');
          setManufacturer(a.manufacturer || '');
          setModel(a.model || '');
          setCondition(a.condition);
          setInventoryStatus(a.inventoryStatus);
          setCurrentUserName(a.currentUserName || '');
          setPhysicalLocation(a.physicalLocation || '');
          setRemarks(a.remarks || '');
        } else {
          throw new Error(data.error || 'Failed to load asset');
        }
      })
      .catch((err) => setLoadError(err.message))
      .finally(() => setIsLoading(false));
  }, [id]);

  // Submit
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    const payload = {
      serialNumber,
      assetTag,
      manufacturer,
      model,
      condition,
      inventoryStatus,
      currentUserName,
      physicalLocation,
      remarks,
    };

    try {
      const res = await fetch(`/api/assets/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.status === 409) {
        setSaveError(`Duplicate serial number: already registered as ${data.conflictingAsset?.internalAssetId}`);
        return;
      }

      if (!res.ok || !data.success) {
        const details = data.details ? Object.values(data.details).flat().join(', ') : data.error;
        setSaveError(details || 'Failed to save changes');
        return;
      }

      setSaveSuccess('Changes saved successfully');
      setTimeout(() => router.push(`/assets/${id}`), 1200);
    } catch {
      setSaveError('Network error — please try again');
    } finally {
      setIsSaving(false);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (loadError || !asset) {
    return (
      <div>
        <PageHeader title="Asset Not Found" />
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <AlertTriangle className="h-12 w-12 text-red-400 mb-3" />
              <p className="text-sm text-slate-600">{loadError || 'Asset not found'}</p>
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
        title={`Edit Asset — ${asset.internalAssetId}`}
        description={`${asset.manufacturer} ${asset.model} (${asset.categoryCode})`}
      >
        <Link href={`/assets/${id}`}>
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back to Detail
          </Button>
        </Link>
      </PageHeader>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardContent className="p-6 space-y-6">
            {/* Identification */}
            <FormSection title="Identification" description="Basic asset identification">
              <FormField id="edit-serialNumber" label="Serial Number">
                <Input
                  id="edit-serialNumber"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                />
              </FormField>
              <FormField id="edit-assetTag" label="Asset Tag">
                <Input
                  id="edit-assetTag"
                  value={assetTag}
                  onChange={(e) => setAssetTag(e.target.value)}
                />
              </FormField>
              <FormField id="edit-manufacturer" label="Manufacturer">
                <Input
                  id="edit-manufacturer"
                  value={manufacturer}
                  onChange={(e) => setManufacturer(e.target.value)}
                />
              </FormField>
              <FormField id="edit-model" label="Model">
                <Input
                  id="edit-model"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                />
              </FormField>
            </FormSection>

            {/* Status */}
            <FormSection title="Status">
              <FormField id="edit-condition" label="Condition" required>
                <Select value={condition} onValueChange={(v) => setCondition(v as AssetCondition)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(ASSET_CONDITIONS).map((c) => (
                      <SelectItem key={c} value={c}>{CONDITION_LABELS[c]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField id="edit-inventoryStatus" label="Inventory Status" required>
                <Select value={inventoryStatus} onValueChange={(v) => setInventoryStatus(v as InventoryStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(INVENTORY_STATUSES).map((s) => (
                      <SelectItem key={s} value={s}>{INVENTORY_STATUS_LABELS[s]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </FormSection>

            {/* Location & User */}
            <FormSection title="Location & Usage">
              <FormRow>
                <FormField id="edit-physicalLocation" label="Physical Location">
                  <Input
                    id="edit-physicalLocation"
                    value={physicalLocation}
                    onChange={(e) => setPhysicalLocation(e.target.value)}
                    placeholder="e.g., 3rd Floor, Room 302"
                  />
                </FormField>
              </FormRow>
              <FormRow>
                <FormField id="edit-currentUserName" label="Current User">
                  <Input
                    id="edit-currentUserName"
                    value={currentUserName}
                    onChange={(e) => setCurrentUserName(e.target.value)}
                    placeholder="Full name of current user"
                  />
                </FormField>
              </FormRow>
              <FormRow>
                <FormField id="edit-remarks" label="Remarks">
                  <textarea
                    id="edit-remarks"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    rows={3}
                    className="flex w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600"
                    placeholder="Optional notes"
                  />
                </FormField>
              </FormRow>
            </FormSection>
          </CardContent>
        </Card>

        {saveError && (
          <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {saveSuccess && (
          <div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{saveSuccess}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pb-6">
          <Link href={`/assets/${id}`}>
            <Button type="button" variant="outline" disabled={isSaving}>
              Cancel
            </Button>
          </Link>
          <Button type="submit" loading={isSaving} disabled={isSaving}>
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
