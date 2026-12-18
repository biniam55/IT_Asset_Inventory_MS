/**
 * User roles in the system
 */
export const USER_ROLES = {
  SUPER_ADMIN: 'super_admin',
  IT_ADMIN: 'it_admin',
  BRANCH_TECHNICIAN: 'branch_technician',
  IT_MANAGER: 'it_manager',
  DIRECTOR: 'director',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

/**
 * Role hierarchy weights (higher = more privileged)
 */
export const ROLE_WEIGHTS: Record<UserRole, number> = {
  [USER_ROLES.SUPER_ADMIN]: 100,
  [USER_ROLES.IT_ADMIN]: 80,
  [USER_ROLES.IT_MANAGER]: 60,
  [USER_ROLES.BRANCH_TECHNICIAN]: 40,
  [USER_ROLES.DIRECTOR]: 20,
};

/**
 * User-friendly role labels
 */
export const ROLE_LABELS: Record<UserRole, string> = {
  [USER_ROLES.SUPER_ADMIN]: 'Super Admin',
  [USER_ROLES.IT_ADMIN]: 'IT Admin',
  [USER_ROLES.BRANCH_TECHNICIAN]: 'Branch Technician',
  [USER_ROLES.IT_MANAGER]: 'IT Manager',
  [USER_ROLES.DIRECTOR]: 'Director',
};

/**
 * Role descriptions
 */
export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  [USER_ROLES.SUPER_ADMIN]: 'Full system access and user management',
  [USER_ROLES.IT_ADMIN]: 'Manage inventory across authorized branches',
  [USER_ROLES.BRANCH_TECHNICIAN]: 'Register and manage assets in assigned branch',
  [USER_ROLES.IT_MANAGER]: 'View inventory and generate reports',
  [USER_ROLES.DIRECTOR]: 'View executive dashboard and reports',
};

/**
 * Check if a role has at least the privilege level of another role
 */
export function hasRolePrivilege(userRole: UserRole, requiredRole: UserRole): boolean {
  return ROLE_WEIGHTS[userRole] >= ROLE_WEIGHTS[requiredRole];
}
