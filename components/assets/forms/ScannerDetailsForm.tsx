'use client';

import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormField, FormSection } from './FormField';

export interface ScannerDetailsData {
  scannerType: string;
  isNetworked: boolean;
  ipAddress: string;
}

export interface ScannerDetailsFormProps {
  data: ScannerDetailsData;
  errors: Partial<Record<keyof ScannerDetailsData, string>>;
  onChange: (field: keyof ScannerDetailsData, value: string | boolean) => void;
}

export function ScannerDetailsForm({ data, errors, onChange }: ScannerDetailsFormProps) {
  return (
    <FormSection title="Scanner Details" description="Scanner specifications">
      <FormField id="scannerType" label="Scanner Type" error={errors.scannerType}>
        <Input
          id="scannerType"
          value={data.scannerType}
          onChange={(e) => onChange('scannerType', e.target.value)}
          placeholder="e.g., Flatbed, Sheetfed"
          error={!!errors.scannerType}
        />
      </FormField>

      <FormField id="isNetworked" label="Networked" error={errors.isNetworked}>
        <Select value={data.isNetworked ? 'true' : 'false'} onValueChange={(val) => onChange('isNetworked', val === 'true')}>
          <SelectTrigger error={!!errors.isNetworked}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="false">No (Local)</SelectItem>
            <SelectItem value="true">Yes (Networked)</SelectItem>
          </SelectContent>
        </Select>
      </FormField>

      <FormField id="ipAddress" label="IP Address" error={errors.ipAddress}>
        <Input
          id="ipAddress"
          value={data.ipAddress}
          onChange={(e) => onChange('ipAddress', e.target.value)}
          placeholder="If networked"
          disabled={!data.isNetworked}
          error={!!errors.ipAddress}
        />
      </FormField>
    </FormSection>
  );
}
