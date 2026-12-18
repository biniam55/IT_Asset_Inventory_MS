'use client';

import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormField, FormSection } from './FormField';

export interface CopyMachineDetailsData {
  isMFP: boolean;
  isNetworked: boolean;
  ipAddress: string;
  tonerModel: string;
  isColorCopier: boolean;
}

export interface CopyMachineDetailsFormProps {
  data: CopyMachineDetailsData;
  errors: Partial<Record<keyof CopyMachineDetailsData, string>>;
  onChange: (field: keyof CopyMachineDetailsData, value: string | boolean) => void;
}

export function CopyMachineDetailsForm({ data, errors, onChange }: CopyMachineDetailsFormProps) {
  return (
    <FormSection title="Copy Machine Details" description="Copier specifications">
      <FormField id="isMFP" label="Multifunction Printer (MFP)" error={errors.isMFP}>
        <Select value={data.isMFP ? 'true' : 'false'} onValueChange={(val) => onChange('isMFP', val === 'true')}>
          <SelectTrigger error={!!errors.isMFP}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="false">No (Copy only)</SelectItem>
            <SelectItem value="true">Yes (Copy/Print/Scan)</SelectItem>
          </SelectContent>
        </Select>
      </FormField>

      <FormField id="isColorCopier" label="Color Copier" error={errors.isColorCopier}>
        <Select value={data.isColorCopier ? 'true' : 'false'} onValueChange={(val) => onChange('isColorCopier', val === 'true')}>
          <SelectTrigger error={!!errors.isColorCopier}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="false">No (Monochrome)</SelectItem>
            <SelectItem value="true">Yes (Color)</SelectItem>
          </SelectContent>
        </Select>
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

      <FormField id="tonerModel" label="Toner Model" error={errors.tonerModel}>
        <Input
          id="tonerModel"
          value={data.tonerModel}
          onChange={(e) => onChange('tonerModel', e.target.value)}
          placeholder="Compatible toner cartridge"
          error={!!errors.tonerModel}
        />
      </FormField>
    </FormSection>
  );
}
