'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormField, FormSection, FormRow } from '@/components/assets/forms/FormField';
import { SESSION_STATUSES, SESSION_STATUS_LABELS, type SessionStatus } from '@/lib/constants/conditions';
import { ArrowLeft, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function NewInventorySessionPage() {
  const router = useRouter();

  const [name, setName] = React.useState('');
  const [year, setYear] = React.useState(new Date().getFullYear().toString());
  const [branchId, setBranchId] = React.useState('');
  const [status, setStatus] = React.useState<SessionStatus>('planned');
  const [startDate, setStartDate] = React.useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = React.useState('');
  const [targetAssetCount, setTargetAssetCount] = React.useState('0');
  const [notes, setNotes] = React.useState('');

  const [branches, setBranches] = React.useState<Array<{ id: string; name: string }>>([]);
  const [isLoadingBranches, setIsLoadingBranches] = React.useState(true);

  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Load branches
  React.useEffect(() => {
    setIsLoadingBranches(true);
    fetch('/api/branches?limit=200', { credentials: 'include' })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setBranches(data.data.map((b: { id: string; name: string }) => ({ id: b.id, name: b.name })));
        }
      })
      .catch(() => setBranches([]))
      .finally(() => setIsLoadingBranches(false));
  }, []);

  function validate(): boolean {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Name is required';
    if (!branchId) errs.branchId = 'Branch is required';
    if (!startDate) errs.startDate = 'Start date is required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    const payload = {
      name: name.trim(),
      year: parseInt(year, 10),
      branchId,
      status,
      startDate,
      endDate: endDate || null,
      targetAssetCount: parseInt(targetAssetCount, 10) || 0,
      notes: notes.trim(),
    };

    try {
      const res = await fetch('/api/inventory-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        const details = data.details ? Object.values(data.details).flat().join(', ') : data.error;
        setSubmitError(details || 'Failed to create session');
        return;
      }

      setSubmitSuccess('Session created successfully');
      setTimeout(() => router.push(`/inventory/${data.data.id}`), 1200);
    } catch {
      setSubmitError('Network error — please try again');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Create Inventory Session"
        description="Set up a new inventory collection session for a branch"
      >
        <Link href="/inventory">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back
          </Button>
        </Link>
      </PageHeader>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardContent className="p-6 space-y-6">
            <FormSection title="Session Details">
              <FormRow>
                <FormField id="name" label="Session Name" required error={errors.name}>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Annual Inventory 2027"
                    error={!!errors.name}
                  />
                </FormField>
              </FormRow>

              <FormField id="year" label="Year" required>
                <Input
                  id="year"
                  type="number"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  min="2000"
                  max="2100"
                />
              </FormField>

              <FormField id="branchId" label="Branch" required error={errors.branchId}>
                <Select value={branchId} onValueChange={setBranchId} disabled={isLoadingBranches}>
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

              <FormField id="status" label="Status" required>
                <Select value={status} onValueChange={(v) => setStatus(v as SessionStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(SESSION_STATUSES).map((s) => (
                      <SelectItem key={s} value={s}>
                        {SESSION_STATUS_LABELS[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField id="startDate" label="Start Date" required error={errors.startDate}>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  error={!!errors.startDate}
                />
              </FormField>

              <FormField id="endDate" label="End Date">
                <Input
                  id="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </FormField>

              <FormRow>
                <FormField id="targetAssetCount" label="Target Asset Count">
                  <Input
                    id="targetAssetCount"
                    type="number"
                    value={targetAssetCount}
                    onChange={(e) => setTargetAssetCount(e.target.value)}
                    min="0"
                  />
                </FormField>
              </FormRow>

              <FormRow>
                <FormField id="notes" label="Notes">
                  <textarea
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    className="flex w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:border-blue-600"
                    placeholder="Optional notes about this session"
                  />
                </FormField>
              </FormRow>
            </FormSection>
          </CardContent>
        </Card>

        {submitError && (
          <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {submitSuccess && (
          <div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{submitSuccess}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pb-6">
          <Link href="/inventory">
            <Button type="button" variant="outline" disabled={isSubmitting}>
              Cancel
            </Button>
          </Link>
          <Button type="submit" loading={isSubmitting} disabled={isSubmitting}>
            Create Session
          </Button>
        </div>
      </form>
    </div>
  );
}
