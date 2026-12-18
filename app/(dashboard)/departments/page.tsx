'use client';

import * as React from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/common/EmptyState';
import { FormField } from '@/components/assets/forms/FormField';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogFooter,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Plus, Layers, Loader2, Pencil, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react';

interface Department {
  id: string;
  branchId: string;
  branchName: string;
  name: string;
  divisionName: string;
  status: 'active' | 'inactive';
}

interface BranchOption { id: string; name: string }

const EMPTY_FORM = { branchId: '', name: '', divisionName: '' };

export default function DepartmentsPage() {
  const [departments, setDepartments] = React.useState<Department[]>([]);
  const [branches, setBranches] = React.useState<BranchOption[]>([]);
  const [filterBranch, setFilterBranch] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Department | null>(null);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ ok: boolean; msg: string } | null>(null);

  const loadBranches = React.useCallback(() => {
    fetch('/api/branches?status=active&limit=200', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => { if (d.success) setBranches(d.data); });
  }, []);

  const loadDepartments = React.useCallback(() => {
    setIsLoading(true);
    const params = new URLSearchParams({ status: 'active', all: 'true' });
    if (filterBranch) params.set('branchId', filterBranch);
    fetch(`/api/departments?${params.toString()}`, { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => { if (d.success) setDepartments(d.data); })
      .finally(() => setIsLoading(false));
  }, [filterBranch]);

  React.useEffect(() => { loadBranches(); }, [loadBranches]);
  React.useEffect(() => { loadDepartments(); }, [loadDepartments]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, branchId: filterBranch || '' });
    setErrors({});
    setFeedback(null);
    setDialogOpen(true);
  };

  const openEdit = (dept: Department) => {
    setEditing(dept);
    setForm({ branchId: dept.branchId, name: dept.name, divisionName: dept.divisionName });
    setErrors({});
    setFeedback(null);
    setDialogOpen(true);
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!editing && !form.branchId) errs.branchId = 'Branch is required';
    if (!form.name.trim()) errs.name = 'Department name is required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      const url = editing ? `/api/departments/${editing.id}` : '/api/departments';
      const method = editing ? 'PATCH' : 'POST';
      const body = editing
        ? { name: form.name, divisionName: form.divisionName }
        : { branchId: form.branchId, name: form.name, divisionName: form.divisionName };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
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
      loadDepartments();
    } catch {
      setFeedback({ ok: false, msg: 'Network error — please try again' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    await fetch(`/api/departments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ status: 'inactive' }),
    });
    loadDepartments();
  };

  return (
    <div>
      <PageHeader title="Departments" description="Manage departments and divisions within each branch">
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Add Department
        </Button>
      </PageHeader>

      {/* Branch filter */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="max-w-xs">
            <Select value={filterBranch} onValueChange={setFilterBranch}>
              <SelectTrigger>
                <SelectValue placeholder="All branches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All branches</SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading && (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
            </div>
          )}

          {!isLoading && departments.length === 0 && (
            <EmptyState
              icon={<Layers className="h-12 w-12" />}
              title={filterBranch ? 'No departments in this branch' : 'No departments yet'}
              description="Add departments to organize assets within branches"
              action={<Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Create First Department</Button>}
            />
          )}

          {!isLoading && departments.length > 0 && (
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Name</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Division</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Branch</th>
                  <th className="px-4 py-3 text-left font-medium text-slate-700">Status</th>
                  <th className="px-4 py-3 text-right font-medium text-slate-700">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {departments.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{d.name}</td>
                    <td className="px-4 py-3 text-slate-600">{d.divisionName || '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{d.branchName}</td>
                    <td className="px-4 py-3">
                      <Badge variant={d.status === 'active' ? 'success' : 'muted'}>{d.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(d)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm"><Trash2 className="h-3.5 w-3.5 text-red-500" /></Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Deactivate Department</AlertDialogTitle>
                              <AlertDialogDescription>
                                Deactivate <strong>{d.name}</strong>? Asset data is preserved.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDeactivate(d.id)}>Deactivate</AlertDialogAction>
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
            <DialogTitle>{editing ? 'Edit Department' : 'Add Department'}</DialogTitle>
            <DialogDescription>
              {editing ? 'Update department details.' : 'Add a new department to a branch.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <FormField id="d-branch" label="Branch" required error={errors.branchId}>
              <Select
                value={form.branchId}
                onValueChange={(v) => setForm((f) => ({ ...f, branchId: v }))}
                disabled={!!editing}
              >
                <SelectTrigger error={!!errors.branchId}>
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField id="d-name" label="Department Name" required error={errors.name}>
              <Input
                id="d-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Finance"
                error={!!errors.name}
              />
            </FormField>

            <FormField id="d-division" label="Division" hint="Optional division within the department">
              <Input
                id="d-division"
                value={form.divisionName}
                onChange={(e) => setForm((f) => ({ ...f, divisionName: e.target.value }))}
                placeholder="e.g. Accounting"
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
              {editing ? 'Save Changes' : 'Create Department'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
