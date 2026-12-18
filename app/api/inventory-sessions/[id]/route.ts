import { NextResponse, type NextRequest } from 'next/server';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { getInventorySessionsCollection } from '@/lib/db/collections';
import { requireAuth, requireBranchAccess } from '@/lib/auth/middleware';
import { auditAction } from '@/lib/services/auditService';
import { SESSION_STATUSES } from '@/lib/constants/conditions';
import type { SessionStatus } from '@/lib/constants/conditions';

export const dynamic = 'force-dynamic';

const UpdateSessionSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  year: z.number().int().min(2000).max(2100).optional(),
  assignedTechnicianIds: z.array(z.string()).optional(),
  status: z.enum(Object.values(SESSION_STATUSES) as [string, ...string[]]).optional(),
  startDate: z.string().optional(),
  endDate: z.string().nullable().optional(),
  targetAssetCount: z.number().int().min(0).optional(),
  notes: z.string().max(1000).optional(),
  isLocked: z.boolean().optional(),
});

/**
 * GET /api/inventory-sessions/[id]
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  const { id } = await params;

  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, error: 'Invalid session ID' }, { status: 400 });
  }

  try {
    const sessions = await getInventorySessionsCollection();
    const session = await sessions.findOne({ _id: new ObjectId(id) });

    if (!session) {
      return NextResponse.json({ success: false, error: 'Session not found' }, { status: 404 });
    }

    // Branch access check
    if (payload.role !== 'super_admin' && !requireBranchAccess(payload, session.branchId.toString())) {
      return NextResponse.json({ success: false, error: 'Access to this session is not authorized' }, { status: 403 });
    }

    const data = {
      id: session._id.toString(),
      name: session.name,
      year: session.year,
      branchId: session.branchId.toString(),
      branchName: session.branchName,
      assignedTechnicianIds: session.assignedTechnicianIds.map((id) => id.toString()),
      status: session.status,
      startDate: session.startDate.toISOString(),
      endDate: session.endDate ? session.endDate.toISOString() : null,
      targetAssetCount: session.targetAssetCount,
      collectedCount: session.collectedCount,
      notes: session.notes,
      isLocked: session.isLocked,
      createdAt: session.createdAt.toISOString(),
      updatedAt: session.updatedAt.toISOString(),
    };

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error(`[GET /api/inventory-sessions/${id}] Error:`, error);
    return NextResponse.json({ success: false, error: 'Failed to fetch session' }, { status: 500 });
  }
}

/**
 * PATCH /api/inventory-sessions/[id]
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  const { id } = await params;

  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, error: 'Invalid session ID' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON' }, { status: 400 });
  }

  const parseResult = UpdateSessionSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { success: false, error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const updates = parseResult.data;

  try {
    const sessions = await getInventorySessionsCollection();
    const existing = await sessions.findOne({ _id: new ObjectId(id) });

    if (!existing) {
      return NextResponse.json({ success: false, error: 'Session not found' }, { status: 404 });
    }

    // Branch access check
    if (payload.role !== 'super_admin' && !requireBranchAccess(payload, existing.branchId.toString())) {
      return NextResponse.json({ success: false, error: 'Access to this session is not authorized' }, { status: 403 });
    }

    // Prevent editing locked sessions
    if (existing.isLocked && !updates.isLocked) {
      return NextResponse.json({ success: false, error: 'Session is locked' }, { status: 403 });
    }

    const updateDoc: Record<string, unknown> = { updatedAt: new Date() };

    if (updates.name !== undefined) updateDoc.name = updates.name;
    if (updates.year !== undefined) updateDoc.year = updates.year;
    if (updates.assignedTechnicianIds !== undefined) {
      updateDoc.assignedTechnicianIds = updates.assignedTechnicianIds.map((id) => new ObjectId(id));
    }
    if (updates.status !== undefined) updateDoc.status = updates.status as SessionStatus;
    if (updates.startDate !== undefined) updateDoc.startDate = new Date(updates.startDate);
    if (updates.endDate !== undefined) updateDoc.endDate = updates.endDate ? new Date(updates.endDate) : null;
    if (updates.targetAssetCount !== undefined) updateDoc.targetAssetCount = updates.targetAssetCount;
    if (updates.notes !== undefined) updateDoc.notes = updates.notes;
    if (updates.isLocked !== undefined) updateDoc.isLocked = updates.isLocked;

    const result = await sessions.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateDoc },
      { returnDocument: 'after' }
    );

    if (!result) {
      return NextResponse.json({ success: false, error: 'Failed to update session' }, { status: 500 });
    }

    // Audit the session update
    await auditAction(payload, 'UPDATE_SESSION', 'inventory_session', id, {
      branchId: existing.branchId.toString(),
      after: updateDoc,
    });

    const data = {
      id: result._id.toString(),
      name: result.name,
      year: result.year,
      branchId: result.branchId.toString(),
      branchName: result.branchName,
      assignedTechnicianIds: result.assignedTechnicianIds.map((id) => id.toString()),
      status: result.status,
      startDate: result.startDate.toISOString(),
      endDate: result.endDate ? result.endDate.toISOString() : null,
      targetAssetCount: result.targetAssetCount,
      collectedCount: result.collectedCount,
      notes: result.notes,
      isLocked: result.isLocked,
      createdAt: result.createdAt.toISOString(),
      updatedAt: result.updatedAt.toISOString(),
    };

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error(`[PATCH /api/inventory-sessions/${id}] Error:`, error);
    return NextResponse.json({ success: false, error: 'Failed to update session' }, { status: 500 });
  }
}

/**
 * DELETE /api/inventory-sessions/[id]
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  const { id } = await params;

  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ success: false, error: 'Invalid session ID' }, { status: 400 });
  }

  try {
    const sessions = await getInventorySessionsCollection();
    const existing = await sessions.findOne({ _id: new ObjectId(id) });

    if (!existing) {
      return NextResponse.json({ success: false, error: 'Session not found' }, { status: 404 });
    }

    // Branch access check
    if (payload.role !== 'super_admin' && !requireBranchAccess(payload, existing.branchId.toString())) {
      return NextResponse.json({ success: false, error: 'Access to this session is not authorized' }, { status: 403 });
    }

    // Prevent deleting locked sessions
    if (existing.isLocked) {
      return NextResponse.json({ success: false, error: 'Cannot delete locked session' }, { status: 403 });
    }

    await sessions.deleteOne({ _id: new ObjectId(id) });

    // Audit the session deletion
    await auditAction(payload, 'DELETE_SESSION', 'inventory_session', id, {
      branchId: existing.branchId.toString(),
      before: { name: existing.name, year: existing.year, status: existing.status },
    });

    return NextResponse.json({ success: true, message: 'Session deleted successfully' });
  } catch (error) {
    console.error(`[DELETE /api/inventory-sessions/${id}] Error:`, error);
    return NextResponse.json({ success: false, error: 'Failed to delete session' }, { status: 500 });
  }
}
