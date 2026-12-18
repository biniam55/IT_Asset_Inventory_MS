'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { useSyncStatus } from '@/hooks/useSyncStatus';
import type { UserDTO } from '@/types/user.types';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { status: syncStatus } = useSyncStatus();
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    // Load current user
    fetch('/api/auth/me', { credentials: 'include' })
      .then((res) => {
        if (!res.ok) {
          router.push('/login');
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.data) {
          setUser(data.data as UserDTO);
        }
      })
      .catch(() => router.push('/login'))
      .finally(() => setLoading(false));
  }, [router]);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" label="Loading..." />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* Sidebar — desktop */}
      <div className="hidden lg:flex lg:flex-col lg:w-64 shrink-0">
        <Sidebar
          userRole={user.role}
          userName={user.fullName}
          branchName={user.primaryBranchName}
          isOnline={syncStatus.isOnline}
          pendingCount={syncStatus.pendingCount + syncStatus.syncingCount}
        />
      </div>

      {/* Sidebar — mobile overlay */}
      {mobileOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 z-50 w-64 lg:hidden">
            <Sidebar
              userRole={user.role}
              userName={user.fullName}
              branchName={user.primaryBranchName}
              isOnline={syncStatus.isOnline}
              pendingCount={syncStatus.pendingCount + syncStatus.syncingCount}
            />
          </div>
        </>
      )}

      {/* Main content area */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <TopBar user={user} onMobileMenuToggle={() => setMobileOpen((o) => !o)} />

        {/* Offline banner */}
        {!syncStatus.isOnline && (
          <div className="bg-orange-500 text-white text-sm text-center py-1.5 px-4 font-medium">
            You are offline — data will sync automatically when connection is restored
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
