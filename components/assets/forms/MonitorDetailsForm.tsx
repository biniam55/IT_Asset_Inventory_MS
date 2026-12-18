'use client';

import { Input } from '@/components/ui/input';
import { FormField, FormSection } from './FormField';

export interface MonitorDetailsData {
  screenSize: string;
  resolution: string;
  panelType: string;
  connectionType: string;
}

export interface MonitorDetailsFormProps {
  data: MonitorDetailsData;
  errors: Partial<Record<keyof MonitorDetailsData, string>>;
  onChange: (field: keyof MonitorDetailsData, value: string) => void;
}

export function MonitorDetailsForm({ data, errors, onChange }: MonitorDetailsFormProps) {
  return (
    <FormSection title="Monitor Details" description="Display specifications">
      <FormField id="screenSize" label="Screen Size" error={errors.screenSize}>
        <Input
          id="screenSize"
          value={data.screenSize}
          onChange={(e) => onChange('screenSize', e.target.value)}
          placeholder='e.g., 24"'
          error={!!errors.screenSize}
        />
      </FormField>

      <FormField id="resolution" label="Resolution" error={errors.resolution}>
        <Input
          id="resolution"
          value={data.resolution}
          onChange={(e) => onChange('resolution', e.target.value)}
          placeholder="e.g., 1920×1080"
          error={!!errors.resolution}
        />
      </FormField>

      <FormField id="panelType" label="Panel Type" error={errors.panelType}>
        <Input
          id="panelType"
          value={data.panelType}
          onChange={(e) => onChange('panelType', e.target.value)}
          placeholder="e.g., IPS, TN, VA"
          error={!!errors.panelType}
        />
      </FormField>

      <FormField id="connectionType" label="Connection Type" error={errors.connectionType}>
        <Input
          id="connectionType"
          value={data.connectionType}
          onChange={(e) => onChange('connectionType', e.target.value)}
          placeholder="e.g., HDMI, DisplayPort, VGA"
          error={!!errors.connectionType}
        />
      </FormField>
    </FormSection>
  );
}
