/**
 * Asset category codes — the canonical identifier used throughout the system
 */
export const ASSET_CATEGORY_CODES = {
  LAPTOP: 'LAPTOP',
  DESKTOP: 'DESKTOP',
  MONITOR: 'MONITOR',
  PRINTER: 'PRINTER',
  SCANNER: 'SCANNER',
  COPY_MACHINE: 'COPY_MACHINE',
  UPS: 'UPS',
} as const;

export type AssetCategoryCode = (typeof ASSET_CATEGORY_CODES)[keyof typeof ASSET_CATEGORY_CODES];

/**
 * Display names per category
 */
export const CATEGORY_LABELS: Record<AssetCategoryCode, string> = {
  LAPTOP: 'Laptop',
  DESKTOP: 'Desktop',
  MONITOR: 'Monitor',
  PRINTER: 'Printer',
  SCANNER: 'Scanner',
  COPY_MACHINE: 'Copy Machine',
  UPS: 'UPS',
};

/**
 * Categories that use the computer details schema
 */
export const COMPUTER_CATEGORIES: AssetCategoryCode[] = [
  ASSET_CATEGORY_CODES.LAPTOP,
  ASSET_CATEGORY_CODES.DESKTOP,
];

export function isComputerCategory(code: string): boolean {
  return COMPUTER_CATEGORIES.includes(code as AssetCategoryCode);
}

/**
 * Icon names (lucide-react) per category
 */
export const CATEGORY_ICONS: Record<AssetCategoryCode, string> = {
  LAPTOP: 'Laptop',
  DESKTOP: 'Monitor',
  MONITOR: 'MonitorCheck',
  PRINTER: 'Printer',
  SCANNER: 'ScanLine',
  COPY_MACHINE: 'Copy',
  UPS: 'Battery',
};

/**
 * Initial seed data for the assetCategories collection
 */
export const SEED_ASSET_CATEGORIES = [
  { code: 'LAPTOP',       name: 'Laptop',       icon: 'Laptop',       detailsSchema: 'computer', isActive: true, sortOrder: 1 },
  { code: 'DESKTOP',      name: 'Desktop',      icon: 'Monitor',      detailsSchema: 'computer', isActive: true, sortOrder: 2 },
  { code: 'MONITOR',      name: 'Monitor',      icon: 'MonitorCheck', detailsSchema: 'monitor',  isActive: true, sortOrder: 3 },
  { code: 'PRINTER',      name: 'Printer',      icon: 'Printer',      detailsSchema: 'printer',  isActive: true, sortOrder: 4 },
  { code: 'SCANNER',      name: 'Scanner',      icon: 'ScanLine',     detailsSchema: 'scanner',  isActive: true, sortOrder: 5 },
  { code: 'COPY_MACHINE', name: 'Copy Machine', icon: 'Copy',         detailsSchema: 'copy_machine', isActive: true, sortOrder: 6 },
  { code: 'UPS',          name: 'UPS',          icon: 'Battery',      detailsSchema: 'ups',      isActive: true, sortOrder: 7 },
] as const;
