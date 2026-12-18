import { ObjectId } from 'mongodb';
import { getAssetsCollection, getBranchesCollection, getDepartmentsCollection, getUsersCollection } from '@/lib/db/collections';
import { generateAssetId } from '@/lib/utils/assetId';
import type { CreateAssetInput } from '@/lib/validations/asset.schema';
import type { JwtPayload } from '@/types/user.types';

/**
 * Check if a serial number already exists in the same branch and category.
 * Returns the existing asset if found, null otherwise.
 */
export async function checkDuplicateSerial(
  serialNumber: string,
  branchId: string,
  categoryCode: string,
  excludeAssetId?: string
): Promise<{ isDuplicate: boolean; existingAsset?: Record<string, unknown> }> {
  if (!serialNumber || !serialNumber.trim()) {
    return { isDuplicate: false };
  }

  const assets = await getAssetsCollection();
  const filter: Record<string, unknown> = {
    serialNumber: { $regex: `^${serialNumber.trim()}$`, $options: 'i' },
    branchId: new ObjectId(branchId),
    categoryCode,
    isDeleted: { $ne: true },
  };

  if (excludeAssetId) {
    filter._id = { $ne: new ObjectId(excludeAssetId) };
  }

  const existing = await assets.findOne(filter);

  if (existing) {
    return {
      isDuplicate: true,
      existingAsset: {
        id: existing._id.toString(),
        internalAssetId: existing.internalAssetId,
        serialNumber: existing.serialNumber,
        manufacturer: existing.manufacturer,
        model: existing.model,
      },
    };
  }

  return { isDuplicate: false };
}

/**
 * Build snapshot data for an asset at creation time.
 * Snapshots preserve the state of referenced entities as they were when the asset was registered.
 */
export async function buildAssetSnapshots(
  branchId: string,
  departmentId: string | null,
  userId: string
): Promise<{
  branchName: string;
  departmentName: string;
  divisionName: string;
  inventoryTakenByName: string;
}> {
  const branches = await getBranchesCollection();
  const departments = await getDepartmentsCollection();
  const users = await getUsersCollection();

  const [branch, department, user] = await Promise.all([
    branches.findOne({ _id: new ObjectId(branchId) }),
    departmentId ? departments.findOne({ _id: new ObjectId(departmentId) }) : null,
    users.findOne({ _id: new ObjectId(userId) }),
  ]);

  return {
    branchName: branch?.name ?? 'Unknown Branch',
    departmentName: department?.name ?? '',
    divisionName: department?.divisionName ?? '',
    inventoryTakenByName: user?.fullName ?? 'Unknown User',
  };
}

/**
 * Prepare a new asset document from validated input.
 * Generates ULID, builds snapshots, sets timestamps.
 */
export async function prepareNewAsset(
  input: CreateAssetInput,
  user: JwtPayload
): Promise<Record<string, unknown>> {
  const internalAssetId = generateAssetId();
  const now = new Date();

  const snapshots = await buildAssetSnapshots(
    input.branchId,
    input.departmentId,
    user.sub
  );

  // Parse inventoryDate if it's a string
  const inventoryDate = typeof input.inventoryDate === 'string'
    ? new Date(input.inventoryDate)
    : input.inventoryDate;

  return {
    internalAssetId,
    serialNumber: input.serialNumber?.trim() || '',
    assetTag: input.assetTag?.trim() || '',
    categoryCode: input.categoryCode,
    categoryId: null, // Populated later if needed
    manufacturer: input.manufacturer?.trim() || '',
    model: input.model?.trim() || '',

    branchId: new ObjectId(input.branchId),
    branchName: snapshots.branchName,
    departmentId: input.departmentId ? new ObjectId(input.departmentId) : null,
    departmentName: snapshots.departmentName,
    divisionName: snapshots.divisionName,
    physicalLocation: input.physicalLocation?.trim() || '',

    condition: input.condition || 'good',
    inventoryStatus: input.inventoryStatus || 'inventoried',
    currentUserName: input.currentUserName?.trim() || '',

    inventoryTakenBy: new ObjectId(user.sub),
    inventoryTakenByName: snapshots.inventoryTakenByName,
    inventoryDate,
    inventorySessionId: input.inventorySessionId ? new ObjectId(input.inventorySessionId) : null,

    details: input.details || {},

    syncOperationId: input.syncOperationId || null,
    source: input.source || 'online',
    remarks: input.remarks?.trim() || '',

    isDeleted: false,
    deletedAt: null,
    deletedBy: null,

    createdAt: now,
    updatedAt: now,
    createdBy: new ObjectId(user.sub),
    lastModifiedBy: new ObjectId(user.sub),
  };
}

/**
 * Calculate changes between old and new asset documents for audit logging.
 */
export function calculateAssetChanges(
  oldDoc: Record<string, unknown>,
  newDoc: Record<string, unknown>
): { before: Record<string, unknown>; after: Record<string, unknown> } {
  const before: Record<string, unknown> = {};
  const after: Record<string, unknown> = {};

  const fieldsToCompare = [
    'serialNumber', 'manufacturer', 'model', 'condition', 'inventoryStatus',
    'currentUserName', 'physicalLocation', 'departmentId', 'remarks',
  ];

  for (const field of fieldsToCompare) {
    if (oldDoc[field] !== newDoc[field]) {
      before[field] = oldDoc[field];
      after[field] = newDoc[field];
    }
  }

  // Check details object deeply
  const oldDetails = oldDoc.details as Record<string, unknown> | undefined;
  const newDetails = newDoc.details as Record<string, unknown> | undefined;

  if (oldDetails && newDetails) {
    const detailsBefore: Record<string, unknown> = {};
    const detailsAfter: Record<string, unknown> = {};
    let hasDetailChanges = false;

    for (const key in newDetails) {
      if (oldDetails[key] !== newDetails[key]) {
        detailsBefore[key] = oldDetails[key];
        detailsAfter[key] = newDetails[key];
        hasDetailChanges = true;
      }
    }

    if (hasDetailChanges) {
      before.details = detailsBefore;
      after.details = detailsAfter;
    }
  }

  return { before, after };
}
