'use client';

import * as React from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormField, FormSection, FormRow } from './FormField';
import { MANAGE_ENGINE_STATUSES, NETSKOPE_STATUSES, MANAGE_ENGINE_LABELS, NETSKOPE_LABELS } from '@/lib/constants/conditions';
import type { ManageEngineStatus, NetskopeStatus } from '@/lib/constants/conditions';

export interface ComputerDetailsData {
  deviceType: 'laptop' | 'desktop';
  hostname: string;
  memoryTagNumber: string;
  processor: string;
  ram: string;
  storage: string;
  operatingSystem: string;
  osVersion: string;
  osInstallDate: string;
  ipAddress: string;
  macAddress: string;
  domainJoined: boolean;
  domainName: string;
  manageEngineStatus: ManageEngineStatus;
  netskopeStatus: NetskopeStatus;
  linkedMonitorAssetId: string;
  linkedMonitorAssetInternalId: string;
}

export interface ComputerDetailsFormProps {
  data: ComputerDetailsData;
  errors: Partial<Record<keyof ComputerDetailsData, string>>;
  onChange: (field: keyof ComputerDetailsData, value: string | boolean) => void;
}

/**
 * Computer-specific details form — shared by Laptop and Desktop.
 */
export function ComputerDetailsForm({ data, errors, onChange }: ComputerDetailsFormProps) {
  return (
    <div className="space-y-6">
      {/* ── System Information ────────────────────────────────────────────── */}
      <FormSection title="System Information" description="Hardware and OS details">
        <FormField id="hostname" label="Hostname" error={errors.hostname}>
          <Input
            id="hostname"
            value={data.hostname}
            onChange={(e) => onChange('hostname', e.target.value)}
            placeholder="Computer name"
            error={!!errors.hostname}
          />
        </FormField>

        <FormField id="memoryTagNumber" label="Memory Tag Number" error={errors.memoryTagNumber}>
          <Input
            id="memoryTagNumber"
            value={data.memoryTagNumber}
            onChange={(e) => onChange('memoryTagNumber', e.target.value)}
            placeholder="RAM module tag if present"
            error={!!errors.memoryTagNumber}
          />
        </FormField>

        <FormField id="processor" label="Processor" error={errors.processor}>
          <Input
            id="processor"
            value={data.processor}
            onChange={(e) => onChange('processor', e.target.value)}
            placeholder="e.g., Intel Core i5-10400"
            error={!!errors.processor}
          />
        </FormField>

        <FormField id="ram" label="RAM" error={errors.ram}>
          <Input
            id="ram"
            value={data.ram}
            onChange={(e) => onChange('ram', e.target.value)}
            placeholder="e.g., 16GB"
            error={!!errors.ram}
          />
        </FormField>

        <FormField id="storage" label="Storage" error={errors.storage} hint="Storage capacity, not to track usage">
          <Input
            id="storage"
            value={data.storage}
            onChange={(e) => onChange('storage', e.target.value)}
            placeholder="e.g., 512GB SSD"
            error={!!errors.storage}
          />
        </FormField>

        <FormField id="operatingSystem" label="Operating System" error={errors.operatingSystem}>
          <Input
            id="operatingSystem"
            value={data.operatingSystem}
            onChange={(e) => onChange('operatingSystem', e.target.value)}
            placeholder="e.g., Windows 11 Pro"
            error={!!errors.operatingSystem}
          />
        </FormField>

        <FormField id="osVersion" label="OS Version" error={errors.osVersion}>
          <Input
            id="osVersion"
            value={data.osVersion}
            onChange={(e) => onChange('osVersion', e.target.value)}
            placeholder="e.g., 22H2"
            error={!!errors.osVersion}
          />
        </FormField>

        <FormField id="osInstallDate" label="OS Install Date" error={errors.osInstallDate}>
          <Input
            id="osInstallDate"
            type="date"
            value={data.osInstallDate}
            onChange={(e) => onChange('osInstallDate', e.target.value)}
            error={!!errors.osInstallDate}
          />
        </FormField>
      </FormSection>

      {/* ── Network Configuration ──────────────────────────────────────────── */}
      <FormSection title="Network Configuration" description="IP, MAC, and domain details">
        <FormField id="ipAddress" label="IP Address" error={errors.ipAddress}>
          <Input
            id="ipAddress"
            value={data.ipAddress}
            onChange={(e) => onChange('ipAddress', e.target.value)}
            placeholder="e.g., 192.168.1.100"
            error={!!errors.ipAddress}
          />
        </FormField>

        <FormField id="macAddress" label="MAC Address" error={errors.macAddress}>
          <Input
            id="macAddress"
            value={data.macAddress}
            onChange={(e) => onChange('macAddress', e.target.value)}
            placeholder="e.g., 00:1A:2B:3C:4D:5E"
            error={!!errors.macAddress}
          />
        </FormField>

        <FormField id="domainJoined" label="Domain Joined" error={errors.domainJoined}>
          <Select value={data.domainJoined ? 'true' : 'false'} onValueChange={(val) => onChange('domainJoined', val === 'true')}>
            <SelectTrigger error={!!errors.domainJoined}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="false">No</SelectItem>
              <SelectItem value="true">Yes</SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        <FormField id="domainName" label="Domain Name" error={errors.domainName}>
          <Input
            id="domainName"
            value={data.domainName}
            onChange={(e) => onChange('domainName', e.target.value)}
            placeholder="If domain-joined"
            disabled={!data.domainJoined}
            error={!!errors.domainName}
          />
        </FormField>
      </FormSection>

      {/* ── Software Status ────────────────────────────────────────────────── */}
      <FormSection title="Software Status" description="Endpoint management and security">
        <FormField id="manageEngineStatus" label="ManageEngine Status" error={errors.manageEngineStatus}>
          <Select
            value={data.manageEngineStatus}
            onValueChange={(val) => onChange('manageEngineStatus', val as ManageEngineStatus)}
          >
            <SelectTrigger error={!!errors.manageEngineStatus}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.values(MANAGE_ENGINE_STATUSES).map((status) => (
                <SelectItem key={status} value={status}>
                  {MANAGE_ENGINE_LABELS[status as ManageEngineStatus]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField id="netskopeStatus" label="Netskope Status" error={errors.netskopeStatus}>
          <Select
            value={data.netskopeStatus}
            onValueChange={(val) => onChange('netskopeStatus', val as NetskopeStatus)}
          >
            <SelectTrigger error={!!errors.netskopeStatus}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.values(NETSKOPE_STATUSES).map((status) => (
                <SelectItem key={status} value={status}>
                  {NETSKOPE_LABELS[status as NetskopeStatus]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      </FormSection>

      {/* ── Linked Monitor (Laptop only) ────────────────────────────────────── */}
      {data.deviceType === 'laptop' && (
        <FormSection title="Linked Monitor" description="If a separate monitor is registered for this laptop">
          <FormRow>
            <FormField
              id="linkedMonitorAssetInternalId"
              label="Linked Monitor Asset ID"
              error={errors.linkedMonitorAssetInternalId}
              hint="ULID of the monitor asset, if registered separately"
            >
              <Input
                id="linkedMonitorAssetInternalId"
                value={data.linkedMonitorAssetInternalId}
                onChange={(e) => onChange('linkedMonitorAssetInternalId', e.target.value)}
                placeholder="Leave blank if none"
                error={!!errors.linkedMonitorAssetInternalId}
              />
            </FormField>
          </FormRow>
        </FormSection>
      )}
    </div>
  );
}
