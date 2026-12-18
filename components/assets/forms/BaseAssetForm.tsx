'use client';

import * as React from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormField, FormSection, FormRow } from './FormField';
import { ASSET_CONDITIONS, INVENTORY_STATUSES, CONDITION_LABELS, INVENTORY_STATUS_LABELS } from '@/lib/constants/conditions';
import type { AssetCondition, InventoryStatus } from '@/lib/constants/conditions';

export interface BaseAssetFormData {
  serialNumber: string;
  assetTag: string;
  manufacturer: string;
  model: string;
  branchId: string;
  departmentId: string;
  divisionName: string;
  physicalLocation: string;
  condition: AssetCondition;
  inventoryStatus: InventoryStatus;
  currentUserName: string;
  inventoryDate: string;
  inventorySessionId: string;
  remarks: string;
}

export interface BaseAssetFormProps {
  data: BaseAssetFormData;
  errors: Partial<Record<keyof BaseAssetFormData, string>>;
  onChange: (field: keyof BaseAssetFormData, value: string) => void;
  branches: Array<{ id: string; name: string }>;
  departments: Array<{ id: string; name: string }>;
  sessions: Array<{ id: string; name: string }>;
  isLoadingBranches?: boolean;
  isLoadingDepartments?: boolean;
  isLoadingSessions?: boolean;
}

/**
 * Base asset form — common fields shared across all asset categories.
 * Handles identification, location, status, and inventory metadata.
 */
export function BaseAssetForm({
  data,
  errors,
  onChange,
  branches,
  departments,
  sessions,
  isLoadingBranches,
  isLoadingDepartments,
  isLoadingSessions,
}: BaseAssetFormProps) {
  return (
    <div className="space-y-6">
      {/* ── Identification ───────────────────────────────────────────────── */}
      <FormSection title="Identification" description="Basic asset identification">
        <FormField id="serialNumber" label="Serial Number" error={errors.serialNumber}>
          <Input
            id="serialNumber"
            value={data.serialNumber}
            onChange={(e) => onChange('serialNumber', e.target.value)}
            placeholder="Manufacturer serial number"
            error={!!errors.serialNumber}
          />
        </FormField>

        <FormField id="assetTag" label="Asset Tag" error={errors.assetTag}>
          <Input
            id="assetTag"
            value={data.assetTag}
            onChange={(e) => onChange('assetTag', e.target.value)}
            placeholder="Physical tag number"
            error={!!errors.assetTag}
          />
        </FormField>

        <FormField id="manufacturer" label="Manufacturer" error={errors.manufacturer}>
          <Input
            id="manufacturer"
            value={data.manufacturer}
            onChange={(e) => onChange('manufacturer', e.target.value)}
            placeholder="e.g., Dell, HP, Lenovo"
            error={!!errors.manufacturer}
          />
        </FormField>

        <FormField id="model" label="Model" error={errors.model}>
          <Input
            id="model"
            value={data.model}
            onChange={(e) => onChange('model', e.target.value)}
            placeholder="Model number or name"
            error={!!errors.model}
          />
        </FormField>
      </FormSection>

      {/* ── Location ──────────────────────────────────────────────────────── */}
      <FormSection title="Location" description="Asset placement and ownership">
        <FormField id="branchId" label="Branch" required error={errors.branchId}>
          <Select value={data.branchId} onValueChange={(val) => onChange('branchId', val)} disabled={isLoadingBranches}>
            <SelectTrigger error={!!errors.branchId}>
              <SelectValue placeholder={isLoadingBranches ? 'Loading branches...' : 'Select branch'} />
            </SelectTrigger>
            <SelectContent>
              {branches.map((branch) => (
                <SelectItem key={branch.id} value={branch.id}>
                  {branch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField id="departmentId" label="Department" error={errors.departmentId}>
          <Select
            value={data.departmentId || ''}
            onValueChange={(val) => onChange('departmentId', val)}
            disabled={!data.branchId || isLoadingDepartments}
          >
            <SelectTrigger error={!!errors.departmentId}>
              <SelectValue placeholder={isLoadingDepartments ? 'Loading departments...' : 'Select department (optional)'} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">None</SelectItem>
              {departments.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormRow>
          <FormField id="physicalLocation" label="Physical Location" error={errors.physicalLocation} hint="Room, floor, or building">
            <Input
              id="physicalLocation"
              value={data.physicalLocation}
              onChange={(e) => onChange('physicalLocation', e.target.value)}
              placeholder="e.g., 3rd Floor, Room 302"
              error={!!errors.physicalLocation}
            />
          </FormField>
        </FormRow>

        <FormRow>
          <FormField id="currentUserName" label="Current User" error={errors.currentUserName} hint="Person currently using this asset">
            <Input
              id="currentUserName"
              value={data.currentUserName}
              onChange={(e) => onChange('currentUserName', e.target.value)}
              placeholder="Full name of current user"
              error={!!errors.currentUserName}
            />
          </FormField>
        </FormRow>
      </FormSection>

      {/* ── Status ────────────────────────────────────────────────────────── */}
      <FormSection title="Status" description="Condition and inventory status">
        <FormField id="condition" label="Condition" required error={errors.condition}>
          <Select value={data.condition} onValueChange={(val) => onChange('condition', val as AssetCondition)}>
            <SelectTrigger error={!!errors.condition}>
              <SelectValue placeholder="Select condition" />
            </SelectTrigger>
            <SelectContent>
              {Object.values(ASSET_CONDITIONS).map((condition) => (
                <SelectItem key={condition} value={condition}>
                  {CONDITION_LABELS[condition as AssetCondition]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField id="inventoryStatus" label="Inventory Status" required error={errors.inventoryStatus}>
          <Select value={data.inventoryStatus} onValueChange={(val) => onChange('inventoryStatus', val as InventoryStatus)}>
            <SelectTrigger error={!!errors.inventoryStatus}>
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              {Object.values(INVENTORY_STATUSES).map((status) => (
                <SelectItem key={status} value={status}>
                  {INVENTORY_STATUS_LABELS[status as InventoryStatus]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      </FormSection>

      {/* ── Inventory Metadata ────────────────────────────────────────────── */}
      <FormSection title="Inventory Metadata" description="When and how this asset was recorded">
        <FormField id="inventoryDate" label="Inventory Date" required error={errors.inventoryDate}>
          <Input
            id="inventoryDate"
            type="date"
            value={data.inventoryDate}
            onChange={(e) => onChange('inventoryDate', e.target.value)}
            error={!!errors.inventoryDate}
          />
        </FormField>

        <FormField id="inventorySessionId" label="Inventory Session" error={errors.inventorySessionId}>
          <Select
            value={data.inventorySessionId || ''}
            onValueChange={(val) => onChange('inventorySessionId', val)}
            disabled={isLoadingSessions}
          >
            <SelectTrigger error={!!errors.inventorySessionId}>
              <SelectValue placeholder={isLoadingSessions ? 'Loading sessions...' : 'Select session (optional)'} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">None</SelectItem>
              {sessions.map((session) => (
                <SelectItem key={session.id} value={session.id}>
                  {session.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormRow>
          <FormField id="remarks" label="Remarks" error={errors.remarks} hint="Any additional notes or observations">
            <textarea
              id="remarks"
              value={data.remarks}
              onChange={(e) => onChange('remarks', e.target.value)}
              rows={3}
              className="flex w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
              placeholder="Optional notes about this asset"
            />
          </FormField>
        </FormRow>
      </FormSection>
    </div>
  );
}
