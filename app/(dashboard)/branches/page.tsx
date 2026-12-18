'use client';

import * as React from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/common/EmptyState';
import { FormField } from '@/components/assets/forms/FormField';
import {
  Dialog, DialogContent, DialogHeader, DialogFooter,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Plus, Building2, Loader2, Pencil, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react';

interface Branch {
  id: string;
  code: string;
  name: string;
  region: string;
  address: string;
  status: 'active' | 'inactive';
}

const EMPTY_FORM = { code: '', name: '', region: '', address: '' };

export default function BranchesPage() {
  const [branches, setBranches] = React.useState<Branch[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Branch | null>(null);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ ok: boolean; msg: string } | null>(null);

  const load = React.useCallback(() => {
    setIsLoading(true);
    fetch('/api/branches?status=active&limit=200', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => { if (d.success) setBranches(d.data); })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setFeedback(null);
    setDialogOpen(true);
  };

  const openEdit = (branch: Branch) => {
    setEditing(branch);
    setForm({ code: branch.code, name: branch.name, region: branch.region, address: branch.address });
    setErrors({});
    setFeedback(null);
    setDialogOpen(true);
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.code.trim()) errs.code = 'Code is required';
    else if (!/^[A-Z0-9_-]+$/.test(form.code)) errs.code = 'Uppercase letters, numbers, hyphens, underscores only';
    if (!form.name.trim()) errs.name = 'Name is required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      const url = editing ? `/api/branches/${editing.id}` : '/api/branches';
      const method = editing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ ...form, code: form.code.toUpperCase() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const msg = data.details
          ? Object.values(data.details).flat().join(', ')
          : (data.error || 'Failed to save');
        setFeedback({ ok: false, msg });
        return;
      }
      setDialogOpen(false);
      load();
    } catch {
      setFeedback({ ok: false, msg: 'Network error — please try again' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    await fetch(`/api/branches/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ status: 'inactive' }),
    });
    load();
  };

  return (
    <div>
      <PageHeader title="Branches" description="Manage company branches and locations">
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Add Branch
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          {isLoading && (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
            </div>
          )}

          {!isLoading && branches.length === 0 && (
            <EmptyState
              icon={<Building2 className="h-12 w-12" />}
              title="No branches yet"
              description="Add branches to start organizing assets by location"
              action={<Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Create First Branch</Button>}
            />
          )}

          {!isLoading && branches.length > 0 && (
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Code</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Name</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700 hidden sm:table-cell">Region</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700 hidden md:table-cell">Address</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Status</th>
                  <th className="px-4 py-3 text-right font-medium text-slate-700">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {branches.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><code className="text-xs font-mono bg-slate-100 px-1.5 py-0.5 rounded">{b.code}</code></td>
                    <td className="px-4 py-3 font-medium text-slate-900">{b.name}</td>
                    <td className="px-4 py-3 text-slate-600 hidden sm:table-cell">{b.region || '—'}</td>
                    <td className="px-4 py-3 text-slate-600 hidden md:table-cell">{b.address || '—'}</td>
                    <td className="px-4 py-3">
                      <Badge variant={b.status === 'active' ? 'success' : 'muted'}>{b.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(b)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm"><Trash2 className="h-3.5 w-3.5 text-red-500" /></Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Deactivate Branch</AlertDialogTitle>
                              <AlertDialogDescription>
                                Deactivate <strong>{b.name}</strong>? Assets and data are preserved.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDeactivate(b.id)}>Deactivate</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Branch' : 'Add Branch'}</DialogTitle>
            <DialogDescription>
              {editing ? 'Update branch details.' : 'Add a new branch to the system.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <FormField id="b-code" label="Branch Code" required error={errors.code}
              hint="Unique uppercase identifier, e.g. HQ, BR01">
              <Input
                id="b-code"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="e.g. HQ"
                disabled={!!editing}
                error={!!errors.code}
              />
            </FormField>
            <FormField id="b-name" label="Branch Name" required error={errors.name}>
              <Input
                id="b-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Head Office"
                error={!!errors.name}
              />
            </FormField>
            <FormField id="b-region" label="Region">
              <Input
                id="b-region"
                value={form.region}
                onChange={(e) => setForm((f) => ({ ...f, region: e.target.value }))}
                placeholder="e.g. Addis Ababa"
              />
            </FormField>
            <FormField id="b-address" label="Address">
              <Input
                id="b-address"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                placeholder="Full address"
              />
            </FormField>

            {feedback && (
              <div className={`flex items-start gap-2 rounded-lg p-3 text-sm ${feedback.ok ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                {feedback.ok ? <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" /> : <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />}
                <span>{feedback.msg}</span>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isSaving}>Cancel</Button>
            <Button onClick={handleSave} loading={isSaving} disabled={isSaving}>
              {editing ? 'Save Changes' : 'Create Branch'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
