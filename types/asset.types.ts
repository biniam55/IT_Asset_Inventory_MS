import type { ObjectId } from 'mongodb';
import type { AssetCategoryCode } from '@/lib/constants/assetCategories';
import type {
  AssetCondition,
  InventoryStatus,
  ManageEngineStatus,
  NetskopeStatus,
  UpsBatteryStatus,
} from '@/lib/constants/conditions';

// ─── Category-specific details subdocuments ──────────────────────────────────

export interface ComputerDetails {
  deviceType: 'laptop' | 'desktop';
  hostname: string;
  memoryTagNumber: string;
  processor: string;
  ram: string;
  storage: string;
  operatingSystem: string;
  osVersion: string;
  osInstallDate: Date | null;
  ipAddress: string;
  macAddress: string;
  domainJoined: boolean;
  domainName: string;
  manageEngineStatus: ManageEngineStatus;
  netskopeStatus: NetskopeStatus;
  /** For laptops only — references a separately registered Monitor asset */
  linkedMonitorAssetId: string | null;
  linkedMonitorAssetInternalId: string | null;
}

export interface MonitorDetails {
  screenSize: string;
  resolution: string;
  panelType: string;
  connectionType: string;
}

export interface PrinterDetails {
  printerType: string;
  isNetworked: boolean;
  ipAddress: string;
  tonerModel: string;
  isColorPrinter: boolean;
}

export interface ScannerDetails {
  scannerType: string;
  isNetworked: boolean;
  ipAddress: string;
}

export interface CopyMachineDetails {
  isMFP: boolean;
  isNetworked: boolean;
  ipAddress: string;
  tonerModel: string;
  isColorCopier: boolean;
}

export interface UpsDetails {
  capacity: string;
  upsType: string;
  batteryStatus: UpsBatteryStatus;
  connectedEquipment: string;
}

export type AssetDetails =
  | ComputerDetails
  | MonitorDetails
  | PrinterDetails
  | ScannerDetails
  | CopyMachineDetails
  | UpsDetails;

// ─── Core Asset document ─────────────────────────────────────────────────────

export interface AssetDocument {
  _id: ObjectId;

  // Identification
  internalAssetId: string;      // ULID — permanent, system-generated
  serialNumber: string;         // Nullable — manufacturer serial
  assetTag: string;             // Physical tag if present

  // Classification
  categoryCode: AssetCategoryCode;
  categoryId: ObjectId;
  manufacturer: string;
  model: string;

  // Location — permanent references + name snapshots
  branchId: ObjectId;
  branchName: string;
  departmentId: ObjectId | null;
  departmentName: string;
  divisionName: string;
  physicalLocation: string;

  // Status
  condition: AssetCondition;
  inventoryStatus: InventoryStatus;

  // Current use (Phase 1 — descriptive, not enforced accountability)
  currentUserName: string;

  // Inventory tracking
  inventoryTakenBy: ObjectId;
  inventoryTakenByName: string;
  inventoryDate: Date;
  inventorySessionId: ObjectId | null;

  // Category-specific details
  details: AssetDetails;

  // Sync / audit
  syncOperationId: string | null;
  source: 'online' | 'offline_sync';
  remarks: string;

  createdAt: Date;
  updatedAt: Date;
  createdBy: ObjectId;
  lastModifiedBy: ObjectId;

  // Soft delete
  isDeleted: boolean;
  deletedAt: Date | null;
  deletedBy: ObjectId | null;
}

/**
 * Asset DTO — safe for API responses, ObjectIds as strings, Dates as ISO strings
 */
export interface AssetDTO {
  id: string;
  internalAssetId: string;
  serialNumber: string;
  assetTag: string;
  categoryCode: AssetCategoryCode;
  categoryId: string;
  manufacturer: string;
  model: string;
  branchId: string;
  branchName: string;
  departmentId: string | null;
  departmentName: string;
  divisionName: string;
  physicalLocation: string;
  condition: AssetCondition;
  inventoryStatus: InventoryStatus;
  currentUserName: string;
  inventoryTakenBy: string;
  inventoryTakenByName: string;
  inventoryDate: string;
  inventorySessionId: string | null;
  details: AssetDetails;
  syncOperationId: string | null;
  source: 'online' | 'offline_sync';
  remarks: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  lastModifiedBy: string;
}

// ─── Inventory session ───────────────────────────────────────────────────────

import type { SessionStatus } from '@/lib/constants/conditions';

export interface InventorySessionDocument {
  _id: ObjectId;
  name: string;
  year: number;
  branchId: ObjectId;
  branchName: string;
  assignedTechnicianIds: ObjectId[];
  status: SessionStatus;
  startDate: Date;
  endDate: Date | null;
  targetAssetCount: number;
  collectedCount: number;
  notes: string;
  isLocked: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy: ObjectId;
}

export interface InventorySessionDTO {
  id: string;
  name: string;
  year: number;
  branchId: string;
  branchName: string;
  assignedTechnicianIds: string[];
  status: SessionStatus;
  startDate: string;
  endDate: string | null;
  targetAssetCount: number;
  collectedCount: number;
  notes: string;
  isLocked: boolean;
  createdAt: string;
  updatedAt: string;
}
