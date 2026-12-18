'use client';

import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormField, FormSection } from './FormField';

export interface PrinterDetailsData {
  printerType: string;
  isNetworked: boolean;
  ipAddress: string;
  tonerModel: string;
  isColorPrinter: boolean;
}

export interface PrinterDetailsFormProps {
  data: PrinterDetailsData;
  errors: Partial<Record<keyof PrinterDetailsData, string>>;
  onChange: (field: keyof PrinterDetailsData, value: string | boolean) => void;
}

export function PrinterDetailsForm({ data, errors, onChange }: PrinterDetailsFormProps) {
  return (
    <FormSection title="Printer Details" description="Printer specifications">
      <FormField id="printerType" label="Printer Type" error={errors.printerType}>
        <Input
          id="printerType"
          value={data.printerType}
          onChange={(e) => onChange('printerType', e.target.value)}
          placeholder="e.g., Laser, Inkjet"
          error={!!errors.printerType}
        />
      </FormField>

      <FormField id="isColorPrinter" label="Color Printer" error={errors.isColorPrinter}>
        <Select value={data.isColorPrinter ? 'true' : 'false'} onValueChange={(val) => onChange('isColorPrinter', val === 'true')}>
          <SelectTrigger error={!!errors.isColorPrinter}>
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
