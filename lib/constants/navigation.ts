import type { UserRole } from './roles';

export interface NavItem {
  label: string;
  href: string;
  icon: string;        // Lucide icon name
  roles?: UserRole[];  // If undefined — all authenticated roles can see it
  badge?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/**
 * Sidebar navigation — groups and items with role visibility rules
 */
export const NAVIGATION: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      {
        label: 'Dashboard',
        href: '/dashboard',
        icon: 'LayoutDashboard',
        // All roles
      },
    ],
  },
  {
    label: 'Inventory',
    items: [
      {
        label: 'Assets',
        href: '/assets',
        icon: 'Package',
      },
      {
        label: 'Import from Excel',
        href: '/assets/import',
        icon: 'Package',
        roles: ['super_admin', 'it_admin'],
      },
      {
        label: 'Inventory Sessions',
        href: '/inventory',
        icon: 'ClipboardList',
      },
      {
        label: 'Reports',
        href: '/reports',
        icon: 'BarChart3',
        roles: ['super_admin', 'it_admin', 'it_manager', 'director'],
      },
      {
        label: 'Sync Operations',
        href: '/sync/operations',
        icon: 'Package',
        roles: ['super_admin', 'it_admin', 'branch_technician'],
      },
    ],
  },
  {
    label: 'Administration',
    items: [
      {
        label: 'Branches',
        href: '/branches',
        icon: 'Building2',
        roles: ['super_admin', 'it_admin', 'it_manager'],
      },
      {
        label: 'Departments',
        href: '/departments',
        icon: 'Layers',
        roles: ['super_admin', 'it_admin'],
      },
      {
        label: 'Users',
        href: '/users',
        icon: 'Users',
        roles: ['super_admin'],
      },
      {
        label: 'Audit Logs',
        href: '/audit-logs',
        icon: 'ScrollText',
        roles: ['super_admin'],
      },
    ],
  },
];
