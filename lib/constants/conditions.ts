/**
 * Physical condition of an asset as assessed during inventory
 */
export const ASSET_CONDITIONS = {
  GOOD: 'good',
  FAIR: 'fair',
  POOR: 'poor',
  FAULTY: 'faulty',
  RETIRED: 'retired',
} as const;

export type AssetCondition = (typeof ASSET_CONDITIONS)[keyof typeof ASSET_CONDITIONS];

export const CONDITION_LABELS: Record<AssetCondition, string> = {
  good: 'Good',
  fair: 'Fair',
  poor: 'Poor',
  faulty: 'Faulty',
  retired: 'Retired',
};

export const CONDITION_COLORS: Record<AssetCondition, string> = {
  good:    'bg-green-100 text-green-800',
  fair:    'bg-yellow-100 text-yellow-800',
  poor:    'bg-orange-100 text-orange-800',
  faulty:  'bg-red-100 text-red-800',
  retired: 'bg-gray-100 text-gray-600',
};

/**
 * Inventory collection status of an asset
 */
export const INVENTORY_STATUSES = {
  INVENTORIED: 'inventoried',
  PENDING:     'pending',
  MISSING:     'missing',
  DISPOSED:    'disposed',
} as const;

export type InventoryStatus = (typeof INVENTORY_STATUSES)[keyof typeof INVENTORY_STATUSES];

export const INVENTORY_STATUS_LABELS: Record<InventoryStatus, string> = {
  inventoried: 'Inventoried',
  pending:     'Pending',
  missing:     'Missing',
  disposed:    'Disposed',
};

export const INVENTORY_STATUS_COLORS: Record<InventoryStatus, string> = {
  inventoried: 'bg-blue-100 text-blue-800',
  pending:     'bg-yellow-100 text-yellow-800',
  missing:     'bg-red-100 text-red-800',
  disposed:    'bg-gray-100 text-gray-600',
};

/**
 * ManageEngine Endpoint Central installation status
 */
export const MANAGE_ENGINE_STATUSES = {
  INSTALLED:     'installed',
  NOT_INSTALLED: 'not_installed',
  UNKNOWN:       'unknown',
} as const;

export type ManageEngineStatus = (typeof MANAGE_ENGINE_STATUSES)[keyof typeof MANAGE_ENGINE_STATUSES];

export const MANAGE_ENGINE_LABELS: Record<ManageEngineStatus, string> = {
  installed:     'Installed',
  not_installed: 'Not Installed',
  unknown:       'Unknown',
};

/**
 * Netskope installation/activity status
 */
export const NETSKOPE_STATUSES = {
  INSTALLED_ACTIVE:   'installed_active',
  INSTALLED_INACTIVE: 'installed_inactive',
  NOT_INSTALLED:      'not_installed',
  UNKNOWN:            'unknown',
} as const;

export type NetskopeStatus = (typeof NETSKOPE_STATUSES)[keyof typeof NETSKOPE_STATUSES];

export const NETSKOPE_LABELS: Record<NetskopeStatus, string> = {
  installed_active:   'Installed & Active',
  installed_inactive: 'Installed & Inactive',
  not_installed:      'Not Installed',
  unknown:            'Unknown',
};

/**
 * UPS battery status
 */
export const UPS_BATTERY_STATUSES = {
  GOOD:    'good',
  REPLACE: 'replace',
  FAILED:  'failed',
  UNKNOWN: 'unknown',
} as const;

export type UpsBatteryStatus = (typeof UPS_BATTERY_STATUSES)[keyof typeof UPS_BATTERY_STATUSES];

export const UPS_BATTERY_LABELS: Record<UpsBatteryStatus, string> = {
  good:    'Good',
  replace: 'Needs Replacement',
  failed:  'Failed',
  unknown: 'Unknown',
};

/**
 * User account status
 */
export const USER_STATUSES = {
  ACTIVE:    'active',
  INACTIVE:  'inactive',
  SUSPENDED: 'suspended',
} as const;

export type UserStatus = (typeof USER_STATUSES)[keyof typeof USER_STATUSES];

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  active:    'Active',
  inactive:  'Inactive',
  suspended: 'Suspended',
};

/**
 * Inventory session status
 */
export const SESSION_STATUSES = {
  PLANNED:    'planned',
  IN_PROGRESS: 'in_progress',
  COMPLETED:  'completed',
  CANCELLED:  'cancelled',
} as const;

export type SessionStatus = (typeof SESSION_STATUSES)[keyof typeof SESSION_STATUSES];

export const SESSION_STATUS_LABELS: Record<SessionStatus, string> = {
  planned:     'Planned',
  in_progress: 'In Progress',
  completed:   'Completed',
  cancelled:   'Cancelled',
};
