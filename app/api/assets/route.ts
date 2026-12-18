import { NextResponse, type NextRequest } from 'next/server';
import { ObjectId } from 'mongodb';
import { getAssetsCollection } from '@/lib/db/collections';
import { requireAuth, requireBranchAccess } from '@/lib/auth/middleware';
import { AssetFilterSchema, CreateAssetSchema } from '@/lib/validations/asset.schema';
import { checkDuplicateSerial, prepareNewAsset } from '@/lib/services/assetService';
import { logAction, toAuditSnapshot } from '@/lib/services/auditService';
import type { AssetDocument } from '@/types/asset.types';

export const dynamic = 'force-dynamic';

/**
 * GET /api/assets
 * List assets with filtering, pagination, and branch scoping.
 * 
 * Query params:
 * - page, limit: pagination
 * - search: full-text search across asset fields
 * - branchId, categoryCode, condition, inventoryStatus, departmentId, inventorySessionId: filters
 * - dateFrom, dateTo: filter by inventoryDate range
 * - sortBy, sortOrder: sorting
 * 
 * Branch scoping: technicians see only their authorized branches; super_admin sees all.
 */
export async function GET(request: NextRequest) {
  // ── Authentication ─────────────────────────────────────────────────
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  // ── Parse and validate query params ────────────────────────────────
  const { searchParams } = new URL(request.url);
  const rawFilters = Object.fromEntries(searchParams.entries());
  const parseResult = AssetFilterSchema.safeParse(rawFilters);

  if (!parseResult.success) {
    return NextResponse.json(
      {
        success: false,
        error: 'Invalid filter parameters',
        details: parseResult.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const filters = parseResult.data;

  // ── Build MongoDB filter with branch scoping ───────────────────────
  const mongoFilter: Record<string, unknown> = {
    isDeleted: { $ne: true },
  };

  // Branch scoping: super_admin sees all; others see only authorized branches
  if (payload.role !== 'super_admin') {
    const authorizedBranches = [...payload.authorizedBranchIds];
    if (payload.primaryBranchId) {
      authorizedBranches.push(payload.primaryBranchId);
    }
    mongoFilter.branchId = { $in: authorizedBranches.map(id => new ObjectId(id)) };
  }

  // Apply user-provided filters
  if (filters.branchId) {
    // User requested a specific branch — ensure they have access
    if (payload.role !== 'super_admin' && !requireBranchAccess(payload, filters.branchId)) {
      return NextResponse.json(
        { success: false, error: 'Access to this branch is not authorized' },
        { status: 403 }
      );
    }
    mongoFilter.branchId = new ObjectId(filters.branchId);
  }

  if (filters.categoryCode) {
    mongoFilter.categoryCode = filters.categoryCode;
  }

  if (filters.condition) {
    mongoFilter.condition = filters.condition;
  }

  if (filters.inventoryStatus) {
    mongoFilter.inventoryStatus = filters.inventoryStatus;
  }

  if (filters.departmentId) {
    mongoFilter.departmentId = new ObjectId(filters.departmentId);
  }

  if (filters.inventorySessionId) {
    mongoFilter.inventorySessionId = new ObjectId(filters.inventorySessionId);
  }

  // Date range filter
  if (filters.dateFrom || filters.dateTo) {
    const dateFilter: Record<string, Date> = {};
    if (filters.dateFrom) dateFilter.$gte = new Date(filters.dateFrom);
    if (filters.dateTo) dateFilter.$lte = new Date(filters.dateTo);
    mongoFilter.inventoryDate = dateFilter;
  }

  // Full-text search
  if (filters.search) {
    mongoFilter.$text = { $search: filters.search };
  }

  // ── Execute query with pagination ──────────────────────────────────
  try {
    const assets = await getAssetsCollection();

    const skip = (filters.page - 1) * filters.limit;
    const sortField = filters.sortBy || 'createdAt';
    const sortDirection = filters.sortOrder === 'asc' ? 1 : -1;

    const [results, totalCount] = await Promise.all([
      assets
        .find(mongoFilter)
        .sort({ [sortField]: sortDirection })
        .skip(skip)
        .limit(filters.limit)
        .toArray(),
      assets.countDocuments(mongoFilter),
    ]);

    // ── Transform to DTOs ──────────────────────────────────────────────
    const data = results.map((doc: AssetDocument) => ({
      id: doc._id.toString(),
      internalAssetId: doc.internalAssetId,
      serialNumber: doc.serialNumber,
      assetTag: doc.assetTag,
      categoryCode: doc.categoryCode,
      categoryId: doc.categoryId?.toString() || null,
      manufacturer: doc.manufacturer,
      model: doc.model,
      branchId: doc.branchId.toString(),
      branchName: doc.branchName,
      departmentId: doc.departmentId?.toString() || null,
      departmentName: doc.departmentName,
      divisionName: doc.divisionName,
      physicalLocation: doc.physicalLocation,
      condition: doc.condition,
      inventoryStatus: doc.inventoryStatus,
      currentUserName: doc.currentUserName,
      inventoryTakenBy: doc.inventoryTakenBy.toString(),
      inventoryTakenByName: doc.inventoryTakenByName,
      inventoryDate: doc.inventoryDate.toISOString(),
      inventorySessionId: doc.inventorySessionId?.toString() || null,
      details: doc.details,
      syncOperationId: doc.syncOperationId,
      source: doc.source,
      remarks: doc.remarks,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
      createdBy: doc.createdBy.toString(),
      lastModifiedBy: doc.lastModifiedBy.toString(),
    }));

    return NextResponse.json({
      success: true,
      data,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        totalCount,
        totalPages: Math.ceil(totalCount / filters.limit),
      },
    });
  } catch (error) {
    console.error('[GET /api/assets] Error fetching assets:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch assets' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/assets
 * Create a new asset with category validation, duplicate detection, and ULID generation.
 * 
 * Request body: CreateAssetInput (validated with discriminated union schema)
 * 
 * Features:
 * - ULID generation for internalAssetId
 * - Duplicate serial number detection (within branch + category)
 * - Snapshot creation (branchName, departmentName, inventoryTakenByName)
 * - Branch access check
 */
export async function POST(request: NextRequest) {
  // ── Authentication ─────────────────────────────────────────────────
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  // ── Parse and validate request body ────────────────────────────────
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid JSON in request body' },
      { status: 400 }
    );
  }

  const parseResult = CreateAssetSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      {
        success: false,
        error: 'Validation failed',
        details: parseResult.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const input = parseResult.data;

  // ── Branch access check ────────────────────────────────────────────
  if (payload.role !== 'super_admin' && !requireBranchAccess(payload, input.branchId)) {
    return NextResponse.json(
      { success: false, error: 'Access to this branch is not authorized' },
      { status: 403 }
    );
  }

  // ── Duplicate serial number check ──────────────────────────────────
  if (input.serialNumber && input.serialNumber.trim()) {
    const duplicateCheck = await checkDuplicateSerial(
      input.serialNumber,
      input.branchId,
      input.categoryCode
    );

    if (duplicateCheck.isDuplicate) {
      return NextResponse.json(
        {
          success: false,
          error: 'Duplicate serial number detected',
          conflictingAsset: duplicateCheck.existingAsset,
        },
        { status: 409 }
      );
    }
  }

  // ── Prepare and insert asset document ──────────────────────────────
  try {
    const assetDoc = await prepareNewAsset(input, payload);
    const assets = await getAssetsCollection();

    const result = await assets.insertOne(assetDoc as any);

    // Audit the creation
    await logAction(payload, {
      action: 'create',
      resourceType: 'asset',
      resourceId: result.insertedId,
      branchId: input.branchId,
      after: toAuditSnapshot(assetDoc, ['internalAssetId', 'serialNumber', 'categoryCode', 'manufacturer', 'model', 'branchName', 'departmentName', 'condition', 'inventoryStatus']),
      metadata: { source: input.source },
    });

    // Fetch the inserted document
    const inserted = await assets.findOne({ _id: result.insertedId });
    if (!inserted) {
      throw new Error('Failed to retrieve inserted asset');
    }

    // ── Transform to DTO ───────────────────────────────────────────────
    const data = {
      id: inserted._id.toString(),
      internalAssetId: inserted.internalAssetId,
      serialNumber: inserted.serialNumber,
      assetTag: inserted.assetTag,
      categoryCode: inserted.categoryCode,
      categoryId: inserted.categoryId?.toString() || null,
      manufacturer: inserted.manufacturer,
      model: inserted.model,
      branchId: inserted.branchId.toString(),
      branchName: inserted.branchName,
      departmentId: inserted.departmentId?.toString() || null,
      departmentName: inserted.departmentName,
      divisionName: inserted.divisionName,
      physicalLocation: inserted.physicalLocation,
      condition: inserted.condition,
      inventoryStatus: inserted.inventoryStatus,
      currentUserName: inserted.currentUserName,
      inventoryTakenBy: inserted.inventoryTakenBy.toString(),
      inventoryTakenByName: inserted.inventoryTakenByName,
      inventoryDate: inserted.inventoryDate.toISOString(),
      inventorySessionId: inserted.inventorySessionId?.toString() || null,
      details: inserted.details,
      syncOperationId: inserted.syncOperationId,
      source: inserted.source,
      remarks: inserted.remarks,
      createdAt: inserted.createdAt.toISOString(),
      updatedAt: inserted.updatedAt.toISOString(),
      createdBy: inserted.createdBy.toString(),
      lastModifiedBy: inserted.lastModifiedBy.toString(),
    };

    return NextResponse.json(
      { success: true, data },
      { status: 201 }
    );
  } catch (error) {
    console.error('[POST /api/assets] Error creating asset:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create asset' },
      { status: 500 }
    );
  }
}
