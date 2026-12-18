import { NextResponse, type NextRequest } from 'next/server';
import { ObjectId } from 'mongodb';
import { getAssetsCollection } from '@/lib/db/collections';
import { requireAuth, requireBranchAccess } from '@/lib/auth/middleware';
import { UpdateAssetSchema } from '@/lib/validations/asset.schema';
import { checkDuplicateSerial, calculateAssetChanges } from '@/lib/services/assetService';
import { logAction, toAuditSnapshot } from '@/lib/services/auditService';
import type { AssetDocument } from '@/types/asset.types';

export const dynamic = 'force-dynamic';

/**
 * GET /api/assets/[id]
 * Retrieve a single asset by ID with branch access check.
 * 
 * Returns 404 if not found or if user doesn't have access to the asset's branch.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // ── Authentication ─────────────────────────────────────────────────
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  const { id } = await params;

  // ── Validate ObjectId ──────────────────────────────────────────────
  if (!ObjectId.isValid(id)) {
    return NextResponse.json(
      { success: false, error: 'Invalid asset ID format' },
      { status: 400 }
    );
  }

  // ── Fetch asset ────────────────────────────────────────────────────
  try {
    const assets = await getAssetsCollection();
    const asset = await assets.findOne({
      _id: new ObjectId(id),
      isDeleted: { $ne: true },
    });

    if (!asset) {
      return NextResponse.json(
        { success: false, error: 'Asset not found' },
        { status: 404 }
      );
    }

    // ── Branch access check ────────────────────────────────────────────
    if (payload.role !== 'super_admin' && !requireBranchAccess(payload, asset.branchId.toString())) {
      return NextResponse.json(
        { success: false, error: 'Access to this asset is not authorized' },
        { status: 403 }
      );
    }

    // ── Transform to DTO ───────────────────────────────────────────────
    const data = {
      id: asset._id.toString(),
      internalAssetId: asset.internalAssetId,
      serialNumber: asset.serialNumber,
      assetTag: asset.assetTag,
      categoryCode: asset.categoryCode,
      categoryId: asset.categoryId?.toString() || null,
      manufacturer: asset.manufacturer,
      model: asset.model,
      branchId: asset.branchId.toString(),
      branchName: asset.branchName,
      departmentId: asset.departmentId?.toString() || null,
      departmentName: asset.departmentName,
      divisionName: asset.divisionName,
      physicalLocation: asset.physicalLocation,
      condition: asset.condition,
      inventoryStatus: asset.inventoryStatus,
      currentUserName: asset.currentUserName,
      inventoryTakenBy: asset.inventoryTakenBy.toString(),
      inventoryTakenByName: asset.inventoryTakenByName,
      inventoryDate: asset.inventoryDate.toISOString(),
      inventorySessionId: asset.inventorySessionId?.toString() || null,
      details: asset.details,
      syncOperationId: asset.syncOperationId,
      source: asset.source,
      remarks: asset.remarks,
      createdAt: asset.createdAt.toISOString(),
      updatedAt: asset.updatedAt.toISOString(),
      createdBy: asset.createdBy.toString(),
      lastModifiedBy: asset.lastModifiedBy.toString(),
    };

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error(`[GET /api/assets/${id}] Error fetching asset:`, error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch asset' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/assets/[id]
 * Update an existing asset with change tracking.
 * 
 * Features:
 * - Partial updates (only provided fields are updated)
 * - Duplicate serial number check (excludes current asset)
 * - Branch access check
 * - Change tracking via calculateAssetChanges()
 * - Updates lastModifiedBy and updatedAt
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // ── Authentication ─────────────────────────────────────────────────
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  const { id } = await params;

  // ── Validate ObjectId ──────────────────────────────────────────────
  if (!ObjectId.isValid(id)) {
    return NextResponse.json(
      { success: false, error: 'Invalid asset ID format' },
      { status: 400 }
    );
  }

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

  const parseResult = UpdateAssetSchema.safeParse(body);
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

  const updates = parseResult.data;

  // ── Fetch existing asset ───────────────────────────────────────────
  try {
    const assets = await getAssetsCollection();
    const existing = await assets.findOne({
      _id: new ObjectId(id),
      isDeleted: { $ne: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Asset not found' },
        { status: 404 }
      );
    }

    // ── Branch access check ────────────────────────────────────────────
    if (payload.role !== 'super_admin' && !requireBranchAccess(payload, existing.branchId.toString())) {
      return NextResponse.json(
        { success: false, error: 'Access to this asset is not authorized' },
        { status: 403 }
      );
    }

    // ── Duplicate serial number check ──────────────────────────────────
    if (updates.serialNumber && updates.serialNumber.trim() && updates.serialNumber !== existing.serialNumber) {
      const duplicateCheck = await checkDuplicateSerial(
        updates.serialNumber,
        existing.branchId.toString(),
        existing.categoryCode,
        id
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

    // ── Build update document ──────────────────────────────────────────
    const updateDoc: Record<string, unknown> = {
      updatedAt: new Date(),
      lastModifiedBy: new ObjectId(payload.sub),
    };

    // Map validated updates to MongoDB fields
    if (updates.serialNumber !== undefined) updateDoc.serialNumber = updates.serialNumber.trim();
    if (updates.assetTag !== undefined) updateDoc.assetTag = updates.assetTag?.trim() || '';
    if (updates.manufacturer !== undefined) updateDoc.manufacturer = updates.manufacturer?.trim() || '';
    if (updates.model !== undefined) updateDoc.model = updates.model?.trim() || '';
    if (updates.condition !== undefined) updateDoc.condition = updates.condition;
    if (updates.inventoryStatus !== undefined) updateDoc.inventoryStatus = updates.inventoryStatus;
    if (updates.currentUserName !== undefined) updateDoc.currentUserName = updates.currentUserName?.trim() || '';
    if (updates.physicalLocation !== undefined) updateDoc.physicalLocation = updates.physicalLocation?.trim() || '';
    if (updates.remarks !== undefined) updateDoc.remarks = updates.remarks?.trim() || '';

    // Handle departmentId update
    if (updates.departmentId !== undefined) {
      updateDoc.departmentId = updates.departmentId ? new ObjectId(updates.departmentId) : null;
    }

    // Handle details updates (merge with existing)
    if (updates.details) {
      updateDoc.details = { ...existing.details, ...updates.details };
    }

    // ── Calculate changes for audit ────────────────────────────────────
    const changes = calculateAssetChanges(
      existing as unknown as Record<string, unknown>,
      { ...existing, ...updateDoc } as Record<string, unknown>
    );

    // ── Execute update ─────────────────────────────────────────────────
    const result = await assets.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateDoc },
      { returnDocument: 'after' }
    );

    if (!result) {
      return NextResponse.json(
        { success: false, error: 'Failed to update asset' },
        { status: 500 }
      );
    }

    // Audit the update with before/after diff
    await logAction(payload, {
      action: 'update',
      resourceType: 'asset',
      resourceId: id,
      branchId: existing.branchId,
      before: Object.keys(changes.before).length > 0 ? changes.before : null,
      after: Object.keys(changes.after).length > 0 ? changes.after : null,
      metadata: {
        internalAssetId: existing.internalAssetId,
        changedFields: Object.keys(changes.after),
      },
    });

    // ── Transform to DTO ───────────────────────────────────────────────
    const data = {
      id: result._id.toString(),
      internalAssetId: result.internalAssetId,
      serialNumber: result.serialNumber,
      assetTag: result.assetTag,
      categoryCode: result.categoryCode,
      categoryId: result.categoryId?.toString() || null,
      manufacturer: result.manufacturer,
      model: result.model,
      branchId: result.branchId.toString(),
      branchName: result.branchName,
      departmentId: result.departmentId?.toString() || null,
      departmentName: result.departmentName,
      divisionName: result.divisionName,
      physicalLocation: result.physicalLocation,
      condition: result.condition,
      inventoryStatus: result.inventoryStatus,
      currentUserName: result.currentUserName,
      inventoryTakenBy: result.inventoryTakenBy.toString(),
      inventoryTakenByName: result.inventoryTakenByName,
      inventoryDate: result.inventoryDate.toISOString(),
      inventorySessionId: result.inventorySessionId?.toString() || null,
      details: result.details,
      syncOperationId: result.syncOperationId,
      source: result.source,
      remarks: result.remarks,
      createdAt: result.createdAt.toISOString(),
      updatedAt: result.updatedAt.toISOString(),
      createdBy: result.createdBy.toString(),
      lastModifiedBy: result.lastModifiedBy.toString(),
    };

    return NextResponse.json({
      success: true,
      data,
      changes: Object.keys(changes.before).length > 0 ? changes : undefined,
    });
  } catch (error) {
    console.error(`[PATCH /api/assets/${id}] Error updating asset:`, error);
    return NextResponse.json(
      { success: false, error: 'Failed to update asset' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/assets/[id]
 * Soft delete an asset (sets isDeleted flag).
 * 
 * Features:
 * - Soft delete (preserves data for audit)
 * - Branch access check
 * - Records deletedBy and deletedAt
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // ── Authentication ─────────────────────────────────────────────────
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  const { id } = await params;

  // ── Validate ObjectId ──────────────────────────────────────────────
  if (!ObjectId.isValid(id)) {
    return NextResponse.json(
      { success: false, error: 'Invalid asset ID format' },
      { status: 400 }
    );
  }

  // ── Fetch and validate asset ───────────────────────────────────────
  try {
    const assets = await getAssetsCollection();
    const existing = await assets.findOne({
      _id: new ObjectId(id),
      isDeleted: { $ne: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Asset not found' },
        { status: 404 }
      );
    }

    // ── Branch access check ────────────────────────────────────────────
    if (payload.role !== 'super_admin' && !requireBranchAccess(payload, existing.branchId.toString())) {
      return NextResponse.json(
        { success: false, error: 'Access to this asset is not authorized' },
        { status: 403 }
      );
    }

    // ── Soft delete ────────────────────────────────────────────────────
    await assets.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          isDeleted: true,
          deletedAt: new Date(),
          deletedBy: new ObjectId(payload.sub),
          updatedAt: new Date(),
        },
      }
    );

    // Audit the soft delete
    await logAction(payload, {
      action: 'soft_delete',
      resourceType: 'asset',
      resourceId: id,
      branchId: existing.branchId,
      before: toAuditSnapshot(existing as unknown as Record<string, unknown>, ['internalAssetId', 'serialNumber', 'categoryCode', 'manufacturer', 'model', 'branchName', 'condition', 'inventoryStatus']),
      after: { isDeleted: true },
      metadata: { internalAssetId: existing.internalAssetId },
    });

    return NextResponse.json({
      success: true,
      message: 'Asset deleted successfully',
    });
  } catch (error) {
    console.error(`[DELETE /api/assets/${id}] Error deleting asset:`, error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete asset' },
      { status: 500 }
    );
  }
}
