'use client';

import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormField, FormSection, FormRow } from './FormField';
import { UPS_BATTERY_STATUSES, UPS_BATTERY_LABELS } from '@/lib/constants/conditions';
import type { UpsBatteryStatus } from '@/lib/constants/conditions';

export interface UpsDetailsData {
  capacity: string;
  upsType: string;
  batteryStatus: UpsBatteryStatus;
  connectedEquipment: string;
}

export interface UpsDetailsFormProps {
  data: UpsDetailsData;
  errors: Partial<Record<keyof UpsDetailsData, string>>;
  onChange: (field: keyof UpsDetailsData, value: string) => void;
}

export function UpsDetailsForm({ data, errors, onChange }: UpsDetailsFormProps) {
  return (
    <FormSection title="UPS Details" description="Uninterruptible Power Supply specifications">
      <FormField id="capacity" label="Capacity" error={errors.capacity}>
        <Input
          id="capacity"
          value={data.capacity}
          onChange={(e) => onChange('capacity', e.target.value)}
          placeholder="e.g., 1500VA, 900W"
          error={!!errors.capacity}
        />
      </FormField>

      <FormField id="upsType" label="UPS Type" error={errors.upsType}>
        <Input
          id="upsType"
          value={data.upsType}
          onChange={(e) => onChange('upsType', e.target.value)}
          placeholder="e.g., Line-interactive, Online"
          error={!!errors.upsType}
        />
      </FormField>

      <FormRow>
        <FormField id="batteryStatus" label="Battery Status" error={errors.batteryStatus}>
          <Select
            value={data.batteryStatus}
            onValueChange={(val) => onChange('batteryStatus', val as UpsBatteryStatus)}
          >
            <SelectTrigger error={!!errors.batteryStatus}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.values(UPS_BATTERY_STATUSES).map((status) => (
                <SelectItem key={status} value={status}>
                  {UPS_BATTERY_LABELS[status as UpsBatteryStatus]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      </FormRow>

      <FormRow>
        <FormField
          id="connectedEquipment"
          label="Connected Equipment"
          error={errors.connectedEquipment}
          hint="Devices powered by this UPS"
        >
          <textarea
            id="connectedEquipment"
            value={data.connectedEquipment}
            onChange={(e) => onChange('connectedEquipment', e.target.value)}
            rows={3}
            className="flex w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
            placeholder="e.g., Desktop PC, Monitor, Router"
          />
        </FormField>
      </FormRow>
    </FormSection>
  );
}
