'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertCircle, Laptop } from 'lucide-react';

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get('from') || '/dashboard';
  const expired = searchParams.get('expired');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Login failed. Check your credentials.');
        return;
      }

      router.push(from);
      router.refresh();
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md shadow-lg border-slate-200">
      <CardHeader className="space-y-2 pb-4">
        {/* Logo mark */}
        <div className="flex justify-center mb-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-700">
            <Laptop className="h-7 w-7 text-white" />
          </div>
        </div>
        <CardTitle className="text-2xl font-bold text-center text-slate-900">
          IT Asset Inventory
        </CardTitle>
        <CardDescription className="text-center">
          Sign in to access the management system
        </CardDescription>
      </CardHeader>

      <CardContent>
        {expired && (
          <div className="mb-4 flex items-start gap-2 rounded-md bg-yellow-50 border border-yellow-200 p-3 text-sm text-yellow-800">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <p>Your session has expired. Please sign in again.</p>
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-800">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email" required>Email address</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              autoComplete="email"
              disabled={loading}
              error={!!error}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password" required>Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              disabled={loading}
              error={!!error}
            />
          </div>

          <Button type="submit" className="w-full h-10" loading={loading} disabled={loading}>
            {loading ? 'Signing in…' : 'Sign In'}
          </Button>
        </form>

        <div className="mt-6 rounded-md bg-slate-50 border border-slate-200 p-3 text-xs text-slate-500 space-y-1">
          <p className="font-medium text-slate-700">First-time setup defaults:</p>
          <p>Email: <span className="font-mono">admin@company.com</span></p>
          <p>Password: <span className="font-mono">ChangeMe@123</span></p>
          <p className="text-orange-600 font-medium mt-1">
            Change this password immediately after first login.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
