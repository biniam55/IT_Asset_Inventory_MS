import type { Collection } from 'mongodb';
import { getDatabase } from './client';
import type { UserDocument } from '@/types/user.types';
import type { BranchDocument, DepartmentDocument } from '@/types/branch.types';
import type { AssetDocument, InventorySessionDocument } from '@/types/asset.types';
import type { SyncOperationDocument } from '@/types/sync.types';

/**
 * Typed collection accessors.
 * Each function returns a strongly-typed MongoDB Collection.
 */

export async function getUsersCollection(): Promise<Collection<UserDocument>> {
  const db = await getDatabase();
  return db.collection<UserDocument>('users');
}

export async function getBranchesCollection(): Promise<Collection<BranchDocument>> {
  const db = await getDatabase();
  return db.collection<BranchDocument>('branches');
}

export async function getDepartmentsCollection(): Promise<Collection<DepartmentDocument>> {
  const db = await getDatabase();
  return db.collection<DepartmentDocument>('departments');
}

export async function getAssetsCollection(): Promise<Collection<AssetDocument>> {
  const db = await getDatabase();
  return db.collection<AssetDocument>('assets');
}

export async function getAssetCategoriesCollection(): Promise<Collection<Record<string, unknown>>> {
  const db = await getDatabase();
  return db.collection('assetCategories');
}

export async function getInventorySessionsCollection(): Promise<Collection<InventorySessionDocument>> {
  const db = await getDatabase();
  return db.collection<InventorySessionDocument>('inventorySessions');
}

export async function getSyncOperationsCollection(): Promise<Collection<SyncOperationDocument>> {
  const db = await getDatabase();
  return db.collection<SyncOperationDocument>('syncOperations');
}

export async function getAuditLogsCollection(): Promise<Collection<Record<string, unknown>>> {
  const db = await getDatabase();
  return db.collection('auditLogs');
}

/**
 * Ensure all required indexes exist.
 * Call this once at application startup or during seeding.
 */
export async function ensureIndexes(): Promise<void> {
  const db = await getDatabase();

  // ── users ──────────────────────────────────────────────────────────
  const users = db.collection('users');
  await users.createIndex({ email: 1 }, { unique: true });
  await users.createIndex({ role: 1 });
  await users.createIndex({ primaryBranchId: 1 });
  await users.createIndex({ status: 1 });

  // ── branches ───────────────────────────────────────────────────────
  const branches = db.collection('branches');
  await branches.createIndex({ code: 1 }, { unique: true });
  await branches.createIndex({ name: 1 });
  await branches.createIndex({ status: 1 });

  // ── departments ────────────────────────────────────────────────────
  const departments = db.collection('departments');
  await departments.createIndex({ branchId: 1 });
  await departments.createIndex({ name: 1 });
  await departments.createIndex({ branchId: 1, name: 1, divisionName: 1 });

  // ── assets ─────────────────────────────────────────────────────────
  const assets = db.collection('assets');
  await assets.createIndex({ internalAssetId: 1 }, { unique: true });
  await assets.createIndex({ serialNumber: 1 }, { sparse: true });
  await assets.createIndex({ branchId: 1, categoryCode: 1 });
  await assets.createIndex({ branchId: 1, inventoryStatus: 1 });
  await assets.createIndex({ inventoryDate: -1 });
  await assets.createIndex({ createdAt: -1 });
  await assets.createIndex({ syncOperationId: 1 }, { unique: true, sparse: true });
  await assets.createIndex({ 'details.hostname': 1 }, { sparse: true });
  await assets.createIndex({ isDeleted: 1 });
  await assets.createIndex({ inventorySessionId: 1 }, { sparse: true });
  // Full-text search index
  await assets.createIndex(
    {
      internalAssetId: 'text',
      serialNumber: 'text',
      model: 'text',
      manufacturer: 'text',
      currentUserName: 'text',
      assetTag: 'text',
    },
    { name: 'asset_text_search' }
  );

  // ── inventorySessions ──────────────────────────────────────────────
  const sessions = db.collection('inventorySessions');
  await sessions.createIndex({ branchId: 1, status: 1 });
  await sessions.createIndex({ branchId: 1, year: 1 });
  await sessions.createIndex({ status: 1 });

  // ── syncOperations ─────────────────────────────────────────────────
  const syncOps = db.collection('syncOperations');
  await syncOps.createIndex({ operationId: 1 }, { unique: true });
  await syncOps.createIndex({ userId: 1 });
  await syncOps.createIndex({ status: 1 });
  await syncOps.createIndex({ submittedAt: -1 });
  // TTL: auto-remove documents 90 days after processedAt
  await syncOps.createIndex(
    { processedAt: 1 },
    { expireAfterSeconds: 60 * 60 * 24 * 90, sparse: true }
  );

  // ── auditLogs ──────────────────────────────────────────────────────
  const auditLogs = db.collection('auditLogs');
  await auditLogs.createIndex({ timestamp: -1 });
  await auditLogs.createIndex({ userId: 1 });
  await auditLogs.createIndex({ resourceType: 1, resourceId: 1 });
  await auditLogs.createIndex({ branchId: 1 });
  // TTL: auto-remove audit logs after 2 years
  await auditLogs.createIndex(
    { timestamp: 1 },
    { expireAfterSeconds: 60 * 60 * 24 * 365 * 2 }
  );

  console.log('[DB] All indexes ensured');
}
