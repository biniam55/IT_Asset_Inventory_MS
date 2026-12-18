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
import { Plus, Users as UsersIcon, Loader2, Pencil, Trash2, AlertCircle, CheckCircle2, Building2 } from 'lucide-react';
import { USER_ROLES, ROLE_LABELS } from '@/lib/constants/roles';

interface User {
  id: string;
  employeeId: string;
  fullName: string;
  email: string;
  role: string;
  status: string;
  primaryBranchId: string | null;
  primaryBranchName: string | null;
  authorizedBranchIds: string[];
}

interface BranchOption { id: string; name: string }

const EMPTY_FORM = {
  employeeId: '',
  fullName: '',
  email: '',
  password: '',
  role: 'branch_technician' as string,
  primaryBranchId: '',
  authorizedBranchIds: [] as string[],
};

export default function UsersPage() {
  const [users, setUsers] = React.useState<User[]>([]);
  const [branches, setBranches] = React.useState<BranchOption[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<User | null>(null);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ ok: boolean; msg: string } | null>(null);

  const load = React.useCallback(() => {
    setIsLoading(true);
    Promise.all([
      fetch('/api/users?limit=200', { credentials: 'include' }).then((r) => r.json()),
      fetch('/api/branches?status=active&all=true', { credentials: 'include' }).then((r) => r.json()),
    ])
      .then(([usersRes, branchesRes]) => {
        if (usersRes.success) setUsers(usersRes.data);
        if (branchesRes.success) setBranches(branchesRes.data);
      })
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

  const openEdit = (user: User) => {
    setEditing(user);
    setForm({
      employeeId: user.employeeId,
      fullName: user.fullName,
      email: user.email,
      password: '', // not sent on edit
      role: user.role,
      primaryBranchId: user.primaryBranchId ?? '',
      authorizedBranchIds: user.authorizedBranchIds ?? [],
    });
    setErrors({});
    setFeedback(null);
    setDialogOpen(true);
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.employeeId.trim()) errs.employeeId = 'Employee ID is required';
    if (!form.fullName.trim()) errs.fullName = 'Full name is required';
    if (!form.email.trim()) errs.email = 'Email is required';
    if (!editing) {
      if (!form.password) {
        errs.password = 'Password is required';
      } else if (form.password.length < 8 ||
        !/[A-Z]/.test(form.password) ||
        !/[a-z]/.test(form.password) ||
        !/[0-9]/.test(form.password)) {
        errs.password = 'Min 8 chars with uppercase, lowercase, and a number';
      }
    }
    if (form.role === USER_ROLES.BRANCH_TECHNICIAN && !form.primaryBranchId) {
      errs.primaryBranchId = 'Primary branch is required for technicians';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      const authorized = form.primaryBranchId
        ? [...new Set([form.primaryBranchId, ...form.authorizedBranchIds])]
        : form.authorizedBranchIds;

      const body = editing
        ? {
            employeeId: form.employeeId,
            fullName: form.fullName,
            email: form.email,
            role: form.role,
            primaryBranchId: form.primaryBranchId || null,
            authorizedBranchIds: authorized,
          }
        : {
            employeeId: form.employeeId,
            fullName: form.fullName,
            email: form.email,
            password: form.password,
            role: form.role,
            primaryBranchId: form.primaryBranchId || null,
            authorizedBranchIds: authorized,
          };

      const url = editing ? `/api/users/${editing.id}` : '/api/users';
      const method = editing ? 'PATCH' : 'POST';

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
      load();
    } catch {
      setFeedback({ ok: false, msg: 'Network error — please try again' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    await fetch(`/api/users/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    load();
  };

  const toggleAuthorizedBranch = (branchId: string) => {
    setForm((f) => ({
      ...f,
      authorizedBranchIds: f.authorizedBranchIds.includes(branchId)
        ? f.authorizedBranchIds.filter((id) => id !== branchId)
        : [...f.authorizedBranchIds, branchId],
    }));
  };

  return (
    <div>
      <PageHeader title="Users" description="Manage user accounts and permissions">
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Add User
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          {isLoading && (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
            </div>
          )}

          {!isLoading && users.length === 0 && (
            <EmptyState
              icon={<UsersIcon className="h-12 w-12" />}
              title="No users yet"
              description="Create user accounts to grant access to the system"
              action={<Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Create First User</Button>}
            />
          )}

          {!isLoading && users.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-slate-700">Employee ID</th>
                    <th className="px-4 py-3 text-left font-medium text-slate-700">Name</th>
                    <th className="px-4 py-3 text-left font-medium text-slate-700 hidden sm:table-cell">Email</th>
                    <th className="px-4 py-3 text-left font-medium text-slate-700">Role</th>
                    <th className="px-4 py-3 text-left font-medium text-slate-700">Branch</th>
                    <th className="px-4 py-3 text-left font-medium text-slate-700">Status</th>
                    <th className="px-4 py-3 text-right font-medium text-slate-700">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3"><code className="text-xs font-mono">{u.employeeId}</code></td>
                      <td className="px-4 py-3 font-medium text-slate-900">{u.fullName}</td>
                      <td className="px-4 py-3 text-slate-600 hidden sm:table-cell">{u.email}</td>
                      <td className="px-4 py-3">
                        <Badge variant={u.role === USER_ROLES.SUPER_ADMIN ? 'default' : 'secondary'}>
                          {ROLE_LABELS[u.role as keyof typeof ROLE_LABELS] ?? u.role}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{u.primaryBranchName ?? '—'}</td>
                      <td className="px-4 py-3">
                        <Badge variant={u.status === 'active' ? 'success' : 'muted'}>{u.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(u)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="sm" disabled={u.role === USER_ROLES.SUPER_ADMIN}>
                                <Trash2 className="h-3.5 w-3.5 text-red-500" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Deactivate User</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Deactivate <strong>{u.fullName}</strong>? They will no longer be able to log in.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeactivate(u.id)}>Deactivate</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit User' : 'Add User'}</DialogTitle>
            <DialogDescription>
              {editing ? 'Update user details. Password is unchanged.' : 'Create a new user account.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField id="u-emp" label="Employee ID" required error={errors.employeeId}>
                <Input
                  id="u-emp"
                  value={form.employeeId}
                  onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))}
                  placeholder="e.g. EMP001"
                  error={!!errors.employeeId}
                />
              </FormField>

              <FormField id="u-name" label="Full Name" required error={errors.fullName}>
                <Input
                  id="u-name"
                  value={form.fullName}
                  onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                  placeholder="e.g. Abebe Kebede"
                  error={!!errors.fullName}
                />
              </FormField>

              <FormField id="u-email" label="Email" required error={errors.email}>
                <Input
                  id="u-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="user@company.com"
                  error={!!errors.email}
                />
              </FormField>

              <FormField id="u-role" label="Role" required>
                <Select
                  value={form.role}
                  onValueChange={(v) => setForm((f) => ({ ...f, role: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.values(USER_ROLES).map((role) => (
                      <SelectItem key={role} value={role}>
                        {ROLE_LABELS[role as keyof typeof ROLE_LABELS]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              {!editing && (
                <FormField
                  id="u-password"
                  label="Password"
                  required
                  error={errors.password}
                  hint="Min 8 chars, uppercase, lowercase, number"
                  className="sm:col-span-2"
                >
                  <Input
                    id="u-password"
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    error={!!errors.password}
                  />
                </FormField>
              )}

              <FormField
                id="u-primary-branch"
                label="Primary Branch"
                error={errors.primaryBranchId}
                hint={form.role === USER_ROLES.BRANCH_TECHNICIAN ? 'Required for technicians' : 'Default branch for this user'}
                className="sm:col-span-2"
              >
                <Select
                  value={form.primaryBranchId}
                  onValueChange={(v) => setForm((f) => ({ ...f, primaryBranchId: v }))}
                >
                  <SelectTrigger error={!!errors.primaryBranchId}>
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            {/* Authorized branches */}
            <FormField
              id="u-authorized"
              label="Authorized Branches"
              hint="Additional branches this user can access (multi-branch technicians)"
              className="sm:col-span-2"
            >
              <div className="border border-slate-200 rounded-md p-3 max-h-40 overflow-y-auto space-y-2">
                {branches.length === 0 && (
                  <p className="text-xs text-slate-400">No branches available — create a branch first</p>
                )}
                {branches.map((b) => {
                  const checked = form.authorizedBranchIds.includes(b.id) || form.primaryBranchId === b.id;
                  return (
                    <label key={b.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={form.primaryBranchId === b.id}
                        onChange={() => toggleAuthorizedBranch(b.id)}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <span className={form.primaryBranchId === b.id ? 'text-slate-400' : 'text-slate-700'}>
                        {b.name}
                        {form.primaryBranchId === b.id && ' (primary)'}
                      </span>
                    </label>
                  );
                })}
              </div>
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
              {editing ? 'Save Changes' : 'Create User'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
