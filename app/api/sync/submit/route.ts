import { NextResponse, type NextRequest } from 'next/server';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { getSyncOperationsCollection, getAssetsCollection } from '@/lib/db/collections';
import { requireAuth } from '@/lib/auth/middleware';
import { CreateAssetSchema, UpdateAssetSchema } from '@/lib/validations/asset.schema';
import { prepareNewAsset, checkDuplicateSerial } from '@/lib/services/assetService';
import { logAction, toAuditSnapshot } from '@/lib/services/auditService';
import type { JwtPayload } from '@/types/user.types';
import type { SyncOperationDocument } from '@/types/sync.types';

export const dynamic = 'force-dynamic';

const SyncSubmitSchema = z.object({
  operationId: z.string().min(1, 'operationId is required'),
  clientId: z.string().min(1),
  type: z.enum(['create_asset', 'update_asset']),
  payload: z.record(z.string(), z.unknown()),
});

/**
 * POST /api/sync/submit
 * 
 * Idempotent sync endpoint for offline operations.
 * Returns one of: completed, conflict, failed
 * 
 * Flow:
 * 1. Check if operationId already exists in syncOperations
 *    - If completed: return success (idempotent)
 *    - If processing/pending: return "in progress"
 * 2. Validate payload with Zod
 * 3. For create_asset: check duplicate serial
 * 4. Execute operation
 * 5. Store result in syncOperations
 */
export async function POST(request: NextRequest) {
  // ── Authentication ─────────────────────────────────────────────────
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload: authPayload } = authResult;

  // ── Parse request body ─────────────────────────────────────────────
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid JSON in request body' },
      { status: 400 }
    );
  }

  const parseResult = SyncSubmitSchema.safeParse(body);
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

  const { operationId, clientId, type, payload } = parseResult.data;

  try {
    const syncOps = await getSyncOperationsCollection();

    // ── Check idempotency ──────────────────────────────────────────────
    const existing = await syncOps.findOne({ operationId });

    if (existing) {
      // Already completed — return success (idempotent)
      if (existing.status === 'completed' && existing.resultResourceId) {
        return NextResponse.json({
          success: true,
          status: 'completed',
          operationId,
          assetId: existing.resultResourceId.toString(),
        });
      }

      // Already failed with conflict
      if (existing.status === 'conflict') {
        return NextResponse.json({
          success: false,
          status: 'conflict',
          operationId,
          conflictDetails: existing.conflictDetails,
        });
      }

      // Still processing or pending — tell client to wait
      if (existing.status === 'processing' || existing.status === 'pending') {
        return NextResponse.json(
          { success: false, error: 'Operation already in progress' },
          { status: 409 }
        );
      }
    }

    // ── Create sync operation record ───────────────────────────────────
    const now = new Date();
    const syncOpDoc: Omit<SyncOperationDocument, '_id'> = {
      operationId,
      clientId,
      userId: new ObjectId(authPayload.sub),
      status: 'processing',
      operationType: type,
      payload,
      resultResourceId: null,
      conflictDetails: null,
      submittedAt: now,
      processedAt: null,
      error: null,
    };

    await syncOps.insertOne(syncOpDoc as any);

    // ── Execute operation ──────────────────────────────────────────────
    if (type === 'create_asset') {
      const result = await handleCreateAsset(operationId, clientId, payload, authPayload);
      return NextResponse.json(result);
    }

    if (type === 'update_asset') {
      const result = await handleUpdateAsset(operationId, payload, authPayload);
      return NextResponse.json(result);
    }

    // Unknown type (shouldn't reach here due to Zod validation)
    await syncOps.updateOne(
      { operationId },
      {
        $set: {
          status: 'failed',
          error: `Unknown operation type: ${type}`,
          processedAt: new Date(),
        },
      }
    );

    return NextResponse.json(
      { success: false, status: 'failed', error: 'Unknown operation type' },
      { status: 400 }
    );
  } catch (error) {
    console.error('[POST /api/sync/submit] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// ─── Operation handlers ───────────────────────────────────────────────────────

async function handleCreateAsset(
  operationId: string,
  clientId: string,
  payload: Record<string, unknown>,
  authPayload: JwtPayload
) {
  const syncOps = await getSyncOperationsCollection();

  try {
    // ── Validate payload ───────────────────────────────────────────────
    const parseResult = CreateAssetSchema.safeParse(payload);
    if (!parseResult.success) {
      await syncOps.updateOne(
        { operationId },
        {
          $set: {
            status: 'failed',
            error: 'Validation failed',
            conflictDetails: parseResult.error.flatten().fieldErrors,
            processedAt: new Date(),
          },
        }
      );

      return {
        success: false,
        status: 'failed',
        error: 'Validation failed',
        details: parseResult.error.flatten().fieldErrors,
      };
    }

    const input = parseResult.data;

    // ── Duplicate check ────────────────────────────────────────────────
    if (input.serialNumber && input.serialNumber.trim()) {
      const duplicateCheck = await checkDuplicateSerial(
        input.serialNumber,
        input.branchId,
        input.categoryCode
      );

      if (duplicateCheck.isDuplicate) {
        // Conflict detected
        const conflictDetails = {
          reason: 'duplicate_serial',
          serverVersion: duplicateCheck.existingAsset,
          clientVersion: payload,
          conflictFields: ['serialNumber'],
        };

        await syncOps.updateOne(
          { operationId },
          {
            $set: {
              status: 'conflict',
              conflictDetails,
              processedAt: new Date(),
            },
          }
        );

        return {
          success: false,
          status: 'conflict',
          conflictDetails,
        };
      }
    }

    // ── Create asset ───────────────────────────────────────────────────
    const assetDoc = await prepareNewAsset(input, authPayload);

    // Add syncOperationId to asset
    (assetDoc as any).syncOperationId = operationId;

    const assets = await getAssetsCollection();
    const insertResult = await assets.insertOne(assetDoc as any);

    // ── Update sync operation record ───────────────────────────────────
    await syncOps.updateOne(
      { operationId },
      {
        $set: {
          status: 'completed',
          resultResourceId: insertResult.insertedId,
          processedAt: new Date(),
        },
      }
    );

    // Audit the synced asset creation
    await logAction(authPayload, {
      action: 'sync_submit',
      resourceType: 'asset',
      resourceId: insertResult.insertedId,
      branchId: (assetDoc as Record<string, unknown>).branchId as ObjectId,
      after: toAuditSnapshot(assetDoc as Record<string, unknown>, ['internalAssetId', 'serialNumber', 'categoryCode', 'manufacturer', 'model']),
      metadata: { operationId, clientId, source: 'offline_sync' },
    });

    return {
      success: true,
      status: 'completed',
      operationId,
      assetId: insertResult.insertedId.toString(),
    };
  } catch (error) {
    // Server error — mark failed
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await syncOps.updateOne(
      { operationId },
      {
        $set: {
          status: 'failed',
          error: errorMessage,
          processedAt: new Date(),
        },
      }
    );

    return {
      success: false,
      status: 'failed',
      error: errorMessage,
    };
  }
}

async function handleUpdateAsset(
  operationId: string,
  payload: Record<string, unknown>,
  authPayload: JwtPayload
) {
  const syncOps = await getSyncOperationsCollection();

  try {
    // Extract assetId from payload
    const assetId = payload.assetId as string | undefined;
    if (!assetId || !ObjectId.isValid(assetId)) {
      await syncOps.updateOne(
        { operationId },
        {
          $set: {
            status: 'failed',
            error: 'Invalid or missing assetId',
            processedAt: new Date(),
          },
        }
      );

      return {
        success: false,
        status: 'failed',
        error: 'Invalid or missing assetId',
      };
    }

    // ── Validate payload ───────────────────────────────────────────────
    const parseResult = UpdateAssetSchema.safeParse(payload);
    if (!parseResult.success) {
      await syncOps.updateOne(
        { operationId },
        {
          $set: {
            status: 'failed',
            error: 'Validation failed',
            conflictDetails: parseResult.error.flatten().fieldErrors,
            processedAt: new Date(),
          },
        }
      );

      return {
        success: false,
        status: 'failed',
        error: 'Validation failed',
        details: parseResult.error.flatten().fieldErrors,
      };
    }

    const updates = parseResult.data;

    // ── Fetch existing asset ───────────────────────────────────────────
    const assets = await getAssetsCollection();
    const existing = await assets.findOne({
      _id: new ObjectId(assetId),
      isDeleted: { $ne: true },
    });

    if (!existing) {
      await syncOps.updateOne(
        { operationId },
        {
          $set: {
            status: 'failed',
            error: 'Asset not found',
            processedAt: new Date(),
          },
        }
      );

      return {
        success: false,
        status: 'failed',
        error: 'Asset not found',
      };
    }

    // ── Build update document ──────────────────────────────────────────
    const updateDoc: Record<string, unknown> = {
      updatedAt: new Date(),
      lastModifiedBy: new ObjectId(authPayload.sub),
      syncOperationId: operationId,
    };

    if (updates.serialNumber !== undefined) updateDoc.serialNumber = updates.serialNumber?.trim() || '';
    if (updates.assetTag !== undefined) updateDoc.assetTag = updates.assetTag?.trim() || '';
    if (updates.manufacturer !== undefined) updateDoc.manufacturer = updates.manufacturer?.trim() || '';
    if (updates.model !== undefined) updateDoc.model = updates.model?.trim() || '';
    if (updates.condition !== undefined) updateDoc.condition = updates.condition;
    if (updates.inventoryStatus !== undefined) updateDoc.inventoryStatus = updates.inventoryStatus;
    if (updates.currentUserName !== undefined) updateDoc.currentUserName = updates.currentUserName?.trim() || '';
    if (updates.physicalLocation !== undefined) updateDoc.physicalLocation = updates.physicalLocation?.trim() || '';
    if (updates.remarks !== undefined) updateDoc.remarks = updates.remarks?.trim() || '';
    if (updates.departmentId !== undefined) {
      updateDoc.departmentId = updates.departmentId ? new ObjectId(updates.departmentId) : null;
    }
    if (updates.details) {
      updateDoc.details = { ...existing.details, ...updates.details };
    }

    // ── Execute update ─────────────────────────────────────────────────
    await assets.updateOne(
      { _id: new ObjectId(assetId) },
      { $set: updateDoc }
    );

    // ── Update sync operation record ───────────────────────────────────
    await syncOps.updateOne(
      { operationId },
      {
        $set: {
          status: 'completed',
          resultResourceId: new ObjectId(assetId),
          processedAt: new Date(),
        },
      }
    );

    // Audit the synced asset update
    await logAction(authPayload, {
      action: 'sync_submit',
      resourceType: 'asset',
      resourceId: assetId,
      branchId: existing.branchId,
      after: updateDoc,
      metadata: { operationId, source: 'offline_sync' },
    });

    return {
      success: true,
      status: 'completed',
      operationId,
      assetId,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await syncOps.updateOne(
      { operationId },
      {
        $set: {
          status: 'failed',
          error: errorMessage,
          processedAt: new Date(),
        },
      }
    );

    return {
      success: false,
      status: 'failed',
      error: errorMessage,
    };
  }
}
