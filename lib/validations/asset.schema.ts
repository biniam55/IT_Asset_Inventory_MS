import { z } from 'zod';
import { ASSET_CATEGORY_CODES } from '@/lib/constants/assetCategories';
import {
  ASSET_CONDITIONS,
  INVENTORY_STATUSES,
  MANAGE_ENGINE_STATUSES,
  NETSKOPE_STATUSES,
  UPS_BATTERY_STATUSES,
} from '@/lib/constants/conditions';

const categoryCodes = Object.values(ASSET_CATEGORY_CODES) as [string, ...string[]];
const conditions = Object.values(ASSET_CONDITIONS) as [string, ...string[]];
const inventoryStatuses = Object.values(INVENTORY_STATUSES) as [string, ...string[]];
const meStatuses = Object.values(MANAGE_ENGINE_STATUSES) as [string, ...string[]];
const netskopeStatuses = Object.values(NETSKOPE_STATUSES) as [string, ...string[]];
const upsBatteryStatuses = Object.values(UPS_BATTERY_STATUSES) as [string, ...string[]];

// ─── Category-specific details schemas ───────────────────────────────────────

const ComputerDetailsSchema = z.object({
  deviceType: z.enum(['laptop', 'desktop']),
  hostname: z.string().max(255).default(''),
  memoryTagNumber: z.string().max(100).default(''),
  processor: z.string().max(200).default(''),
  ram: z.string().max(50).default(''),
  storage: z.string().max(100).default(''),
  operatingSystem: z.string().max(100).default(''),
  osVersion: z.string().max(100).default(''),
  osInstallDate: z.string().nullable().default(null),
  ipAddress: z.string().max(45).default(''),
  macAddress: z.string().max(17).default(''),
  domainJoined: z.boolean().default(false),
  domainName: z.string().max(255).default(''),
  manageEngineStatus: z.enum(meStatuses as [string, ...string[]]).default('unknown'),
  netskopeStatus: z.enum(netskopeStatuses as [string, ...string[]]).default('unknown'),
  linkedMonitorAssetId: z.string().nullable().default(null),
  linkedMonitorAssetInternalId: z.string().nullable().default(null),
});

const MonitorDetailsSchema = z.object({
  screenSize: z.string().max(20).default(''),
  resolution: z.string().max(20).default(''),
  panelType: z.string().max(50).default(''),
  connectionType: z.string().max(100).default(''),
});

const PrinterDetailsSchema = z.object({
  printerType: z.string().max(50).default(''),
  isNetworked: z.boolean().default(false),
  ipAddress: z.string().max(45).default(''),
  tonerModel: z.string().max(100).default(''),
  isColorPrinter: z.boolean().default(false),
});

const ScannerDetailsSchema = z.object({
  scannerType: z.string().max(50).default(''),
  isNetworked: z.boolean().default(false),
  ipAddress: z.string().max(45).default(''),
});

const CopyMachineDetailsSchema = z.object({
  isMFP: z.boolean().default(false),
  isNetworked: z.boolean().default(false),
  ipAddress: z.string().max(45).default(''),
  tonerModel: z.string().max(100).default(''),
  isColorCopier: z.boolean().default(false),
});

const UpsDetailsSchema = z.object({
  capacity: z.string().max(50).default(''),
  upsType: z.string().max(50).default(''),
  batteryStatus: z.enum(upsBatteryStatuses as [string, ...string[]]).default('unknown'),
  connectedEquipment: z.string().max(500).default(''),
});

// ─── Base asset schema ────────────────────────────────────────────────────────

const BaseAssetSchema = z.object({
  serialNumber: z.string().max(255).default(''),
  assetTag: z.string().max(100).default(''),
  categoryCode: z.enum(categoryCodes as [string, ...string[]]),
  manufacturer: z.string().max(100).default(''),
  model: z.string().max(200).default(''),
  branchId: z.string().min(1, 'Branch is required'),
  departmentId: z.string().nullable().default(null),
  divisionName: z.string().max(100).default(''),
  physicalLocation: z.string().max(255).default(''),
  condition: z.enum(conditions as [string, ...string[]]).default('good'),
  inventoryStatus: z.enum(inventoryStatuses as [string, ...string[]]).default('inventoried'),
  currentUserName: z.string().max(200).default(''),
  inventoryDate: z.string().min(1, 'Inventory date is required'),
  inventorySessionId: z.string().nullable().default(null),
  remarks: z.string().max(1000).default(''),
  syncOperationId: z.string().nullable().default(null),
  source: z.enum(['online', 'offline_sync']).default('online'),
});

// ─── Full create schemas per category ────────────────────────────────────────

export const CreateLaptopSchema = BaseAssetSchema.extend({
  categoryCode: z.literal(ASSET_CATEGORY_CODES.LAPTOP),
  details: ComputerDetailsSchema.extend({ deviceType: z.literal('laptop') }),
});

export const CreateDesktopSchema = BaseAssetSchema.extend({
  categoryCode: z.literal(ASSET_CATEGORY_CODES.DESKTOP),
  details: ComputerDetailsSchema.extend({ deviceType: z.literal('desktop') }),
});

export const CreateMonitorSchema = BaseAssetSchema.extend({
  categoryCode: z.literal(ASSET_CATEGORY_CODES.MONITOR),
  details: MonitorDetailsSchema,
});

export const CreatePrinterSchema = BaseAssetSchema.extend({
  categoryCode: z.literal(ASSET_CATEGORY_CODES.PRINTER),
  details: PrinterDetailsSchema,
});

export const CreateScannerSchema = BaseAssetSchema.extend({
  categoryCode: z.literal(ASSET_CATEGORY_CODES.SCANNER),
  details: ScannerDetailsSchema,
});

export const CreateCopyMachineSchema = BaseAssetSchema.extend({
  categoryCode: z.literal(ASSET_CATEGORY_CODES.COPY_MACHINE),
  details: CopyMachineDetailsSchema,
});

export const CreateUpsSchema = BaseAssetSchema.extend({
  categoryCode: z.literal(ASSET_CATEGORY_CODES.UPS),
  details: UpsDetailsSchema,
});

/**
 * Discriminated union — validates any asset type based on categoryCode
 */
export const CreateAssetSchema = z.discriminatedUnion('categoryCode', [
  CreateLaptopSchema,
  CreateDesktopSchema,
  CreateMonitorSchema,
  CreatePrinterSchema,
  CreateScannerSchema,
  CreateCopyMachineSchema,
  CreateUpsSchema,
]);

/**
 * Update schema — all fields optional except we still validate structure
 */
export const UpdateAssetSchema = BaseAssetSchema.partial().extend({
  details: z.record(z.string(), z.unknown()).optional(),
});

export const AssetFilterSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  search: z.string().max(200).optional(),
  branchId: z.string().optional(),
  categoryCode: z.string().optional(),
  condition: z.string().optional(),
  inventoryStatus: z.string().optional(),
  departmentId: z.string().optional(),
  inventorySessionId: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  sortBy: z.string().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateAssetInput = z.infer<typeof CreateAssetSchema>;
export type UpdateAssetInput = z.infer<typeof UpdateAssetSchema>;
export type AssetFilterInput = z.infer<typeof AssetFilterSchema>;
