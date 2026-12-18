'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Package, ClipboardList, BarChart3,
  Building2, Layers, Users, ScrollText, ChevronRight,
  Wifi, WifiOff, Laptop,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import type { UserRole } from '@/lib/constants/roles';
import { NAVIGATION, type NavItem } from '@/lib/constants/navigation';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Package,
  ClipboardList,
  BarChart3,
  Building2,
  Layers,
  Users,
  ScrollText,
};

interface SidebarProps {
  userRole: UserRole;
  userName: string;
  branchName?: string | null;
  isOnline?: boolean;
  pendingCount?: number;
}

function NavLink({ item, currentPath }: { item: NavItem; currentPath: string }) {
  const Icon = ICON_MAP[item.icon] ?? Package;
  const isActive = currentPath === item.href || currentPath.startsWith(item.href + '/');

  return (
    <Link
      href={item.href}
      className={cn(
        'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors group',
        isActive
          ? 'bg-blue-700 text-white'
          : 'text-slate-300 hover:bg-white/10 hover:text-white'
      )}
    >
      <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-white' : 'text-slate-400 group-hover:text-white')} />
      <span className="flex-1">{item.label}</span>
      {item.badge && (
        <span className="text-xs bg-blue-500 text-white px-1.5 py-0.5 rounded-full">
          {item.badge}
        </span>
      )}
    </Link>
  );
}

export function Sidebar({ userRole, userName, branchName, isOnline = true, pendingCount = 0 }: SidebarProps) {
  const pathname = usePathname();

  const visibleGroups = NAVIGATION.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => !item.roles || item.roles.includes(userRole)
    ),
  })).filter((group) => group.items.length > 0);

  return (
    <aside className="flex flex-col h-full bg-slate-900 text-white w-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-700 shrink-0">
          <Laptop className="h-5 w-5 text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white leading-tight truncate">IT Asset Inventory</p>
          <p className="text-xs text-slate-400 truncate">Management System</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {visibleGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink key={item.href} item={item} currentPath={pathname} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Sync status indicator */}
      <div className="px-3 pb-2">
        <div className={cn(
          'flex items-center gap-2 px-3 py-2 rounded-md text-xs',
          isOnline ? 'bg-green-900/40 text-green-400' : 'bg-orange-900/40 text-orange-400'
        )}>
          {isOnline
            ? <Wifi className="h-3.5 w-3.5" />
            : <WifiOff className="h-3.5 w-3.5" />
          }
          <span className="flex-1">{isOnline ? 'Connected' : 'Offline mode'}</span>
          {pendingCount > 0 && (
            <span className="bg-orange-500 text-white px-1.5 py-0.5 rounded-full font-medium">
              {pendingCount}
            </span>
          )}
        </div>
      </div>

      {/* User info */}
      <div className="px-3 pb-4 pt-2 border-t border-white/10">
        <div className="flex items-center gap-3 px-2 py-2 rounded-md">
          <div className="h-8 w-8 rounded-full bg-blue-700/60 flex items-center justify-center shrink-0">
            <span className="text-xs font-semibold text-white">
              {userName.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-white truncate">{userName}</p>
            {branchName && (
              <p className="text-xs text-slate-400 truncate">{branchName}</p>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
