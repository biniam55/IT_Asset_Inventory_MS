import { NextResponse, type NextRequest } from 'next/server';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { getInventorySessionsCollection } from '@/lib/db/collections';
import { requireAuth, requireBranchAccess } from '@/lib/auth/middleware';
import { auditAction } from '@/lib/services/auditService';
import { SESSION_STATUSES } from '@/lib/constants/conditions';
import type { SessionStatus } from '@/lib/constants/conditions';
import type { InventorySessionDocument } from '@/types/asset.types';

export const dynamic = 'force-dynamic';

// ─── Validation schemas ───────────────────────────────────────────────────────

const CreateSessionSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  year: z.number().int().min(2000).max(2100),
  branchId: z.string().min(1, 'Branch is required'),
  assignedTechnicianIds: z.array(z.string()).default([]),
  status: z.enum(Object.values(SESSION_STATUSES) as [string, ...string[]]).default('planned'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().nullable().default(null),
  targetAssetCount: z.number().int().min(0).default(0),
  notes: z.string().max(1000).default(''),
});

const UpdateSessionSchema = CreateSessionSchema.partial();

const ListSessionSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  branchId: z.string().optional(),
  status: z.string().optional(),
  year: z.coerce.number().int().optional(),
});

// ─── GET /api/inventory-sessions ──────────────────────────────────────────────

/**
 * List inventory sessions with filters, pagination, branch scoping.
 */
export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  const { searchParams } = new URL(request.url);
  const rawFilters = Object.fromEntries(searchParams.entries());
  const parseResult = ListSessionSchema.safeParse(rawFilters);

  if (!parseResult.success) {
    return NextResponse.json(
      { success: false, error: 'Invalid filter parameters', details: parseResult.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const filters = parseResult.data;

  try {
    const sessions = await getInventorySessionsCollection();
    const mongoFilter: Record<string, unknown> = {};

    // Branch scoping
    if (payload.role !== 'super_admin') {
      const authorizedBranches = [...payload.authorizedBranchIds];
      if (payload.primaryBranchId) authorizedBranches.push(payload.primaryBranchId);
      mongoFilter.branchId = { $in: authorizedBranches.map((id) => new ObjectId(id)) };
    }

    if (filters.branchId) {
      if (payload.role !== 'super_admin' && !requireBranchAccess(payload, filters.branchId)) {
        return NextResponse.json({ success: false, error: 'Access to this branch is not authorized' }, { status: 403 });
      }
      mongoFilter.branchId = new ObjectId(filters.branchId);
    }

    if (filters.status) mongoFilter.status = filters.status;
    if (filters.year) mongoFilter.year = filters.year;

    const skip = (filters.page - 1) * filters.limit;

    const [results, totalCount] = await Promise.all([
      sessions.find(mongoFilter).sort({ startDate: -1 }).skip(skip).limit(filters.limit).toArray(),
      sessions.countDocuments(mongoFilter),
    ]);

    const data = results.map((s: InventorySessionDocument) => ({
      id: s._id.toString(),
      name: s.name,
      year: s.year,
      branchId: s.branchId.toString(),
      branchName: s.branchName,
      assignedTechnicianIds: s.assignedTechnicianIds.map((id) => id.toString()),
      status: s.status,
      startDate: s.startDate.toISOString(),
      endDate: s.endDate ? s.endDate.toISOString() : null,
      targetAssetCount: s.targetAssetCount,
      collectedCount: s.collectedCount,
      notes: s.notes,
      isLocked: s.isLocked,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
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
    console.error('[GET /api/inventory-sessions] Error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch sessions' }, { status: 500 });
  }
}

// ─── POST /api/inventory-sessions ─────────────────────────────────────────────

/**
 * Create a new inventory session.
 */
export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON in request body' }, { status: 400 });
  }

  const parseResult = CreateSessionSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { success: false, error: 'Validation failed', details: parseResult.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const input = parseResult.data;

  // Branch access check
  if (payload.role !== 'super_admin' && !requireBranchAccess(payload, input.branchId)) {
    return NextResponse.json({ success: false, error: 'Access to this branch is not authorized' }, { status: 403 });
  }

  try {
    // Fetch branch name for snapshot
    const { getBranchesCollection } = await import('@/lib/db/collections');
    const branches = await getBranchesCollection();
    const branch = await branches.findOne({ _id: new ObjectId(input.branchId) });

    if (!branch) {
      return NextResponse.json({ success: false, error: 'Branch not found' }, { status: 400 });
    }

    const now = new Date();
    const doc = {
      name: input.name,
      year: input.year,
      branchId: new ObjectId(input.branchId),
      branchName: branch.name,
      assignedTechnicianIds: input.assignedTechnicianIds.map((id) => new ObjectId(id)),
      status: input.status as SessionStatus,
      startDate: new Date(input.startDate),
      endDate: input.endDate ? new Date(input.endDate) : null,
      targetAssetCount: input.targetAssetCount,
      collectedCount: 0,
      notes: input.notes,
      isLocked: false,
      createdAt: now,
      updatedAt: now,
      createdBy: new ObjectId(payload.sub),
    };

    const sessions = await getInventorySessionsCollection();
    const result = await sessions.insertOne(doc as any);

    // Audit the session creation
    await auditAction(payload, 'CREATE_SESSION', 'inventory_session', result.insertedId.toString(), {
      branchId: input.branchId,
      after: { name: input.name, year: input.year, status: input.status, targetAssetCount: input.targetAssetCount },
    });

    const inserted = await sessions.findOne({ _id: result.insertedId });
    if (!inserted) throw new Error('Failed to retrieve inserted session');

    const data = {
      id: inserted._id.toString(),
      name: inserted.name,
      year: inserted.year,
      branchId: inserted.branchId.toString(),
      branchName: inserted.branchName,
      assignedTechnicianIds: inserted.assignedTechnicianIds.map((id: ObjectId) => id.toString()),
      status: inserted.status,
      startDate: inserted.startDate.toISOString(),
      endDate: inserted.endDate ? inserted.endDate.toISOString() : null,
      targetAssetCount: inserted.targetAssetCount,
      collectedCount: inserted.collectedCount,
      notes: inserted.notes,
      isLocked: inserted.isLocked,
      createdAt: inserted.createdAt.toISOString(),
      updatedAt: inserted.updatedAt.toISOString(),
    };

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    console.error('[POST /api/inventory-sessions] Error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create session' }, { status: 500 });
  }
}
