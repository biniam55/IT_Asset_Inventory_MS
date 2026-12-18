'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { UserDTO } from '@/types/user.types';

interface AuthState {
  user: UserDTO | null;
  loading: boolean;
  error: string | null;
}

export function useAuth() {
  const router = useRouter();
  const [state, setState] = useState<AuthState>({
    user: null,
    loading: true,
    error: null,
  });

  const fetchUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (!res.ok) {
        setState({ user: null, loading: false, error: null });
        return;
      }
      const data = await res.json();
      setState({ user: data.data as UserDTO, loading: false, error: null });
    } catch {
      setState({ user: null, loading: false, error: 'Failed to fetch user' });
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } finally {
      setState({ user: null, loading: false, error: null });
      router.push('/login');
    }
  }, [router]);

  const refresh = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    fetchUser();
  }, [fetchUser]);

  return { ...state, logout, refresh };
}
