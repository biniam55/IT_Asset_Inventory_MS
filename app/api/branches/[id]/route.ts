import { type NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAuth, requireRole } from '@/lib/auth/middleware';
import { getBranchesCollection } from '@/lib/db/collections';
import { UpdateBranchSchema } from '@/lib/validations/branch.schema';

export const dynamic = 'force-dynamic';
import { auditAction } from '@/lib/services/auditService';
import { serializeDocument } from '@/lib/utils/serialize';
import { USER_ROLES } from '@/lib/constants/roles';

type RouteContext = { params: Promise<{ id: string }> };

// GET /api/branches/[id]
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const authResult = await requireAuth(request);
    if (authResult instanceof NextResponse) return authResult;

    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid branch ID' }, { status: 400 });
    }

    const branches = await getBranchesCollection();
    const branch = await branches.findOne({ _id: new ObjectId(id) });
    if (!branch) {
      return NextResponse.json({ success: false, error: 'Branch not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: serializeDocument(branch as Record<string, unknown>) });
  } catch (error) {
    console.error('[Branches] GET/:id error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch branch' }, { status: 500 });
  }
}

// PATCH /api/branches/[id] — Super Admin only
export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const authResult = await requireRole(request, USER_ROLES.SUPER_ADMIN);
    if (authResult instanceof NextResponse) return authResult;
    const { payload } = authResult;

    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid branch ID' }, { status: 400 });
    }

    const body = await request.json();
    const parsed = UpdateBranchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 422 }
      );
    }

    const data = parsed.data;
    const branches = await getBranchesCollection();
    const existing = await branches.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Branch not found' }, { status: 404 });
    }

    // Check code uniqueness if changing code
    if (data.code && data.code !== existing.code) {
      const codeTaken = await branches.findOne({ code: data.code.toUpperCase() });
      if (codeTaken) {
        return NextResponse.json({ success: false, error: 'Branch code already in use' }, { status: 409 });
      }
    }

    const updateFields: Record<string, unknown> = { updatedAt: new Date() };
    if (data.code) updateFields.code = data.code.toUpperCase();
    if (data.name) updateFields.name = data.name.trim();
    if (data.region !== undefined) updateFields.region = data.region.trim();
    if (data.address !== undefined) updateFields.address = data.address.trim();
    if (data.status) updateFields.status = data.status;

    await branches.updateOne({ _id: new ObjectId(id) }, { $set: updateFields });

    await auditAction(payload, 'UPDATE_BRANCH', 'branch', id, {
      changes: { before: serializeDocument(existing as Record<string, unknown>), after: updateFields },
    });

    const updated = await branches.findOne({ _id: new ObjectId(id) });
    return NextResponse.json({ success: true, data: serializeDocument(updated as Record<string, unknown>) });
  } catch (error) {
    console.error('[Branches] PATCH/:id error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update branch' }, { status: 500 });
  }
}

// DELETE /api/branches/[id] — Super Admin only (soft delete)
export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const authResult = await requireRole(request, USER_ROLES.SUPER_ADMIN);
    if (authResult instanceof NextResponse) return authResult;
    const { payload } = authResult;

    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid branch ID' }, { status: 400 });
    }

    const branches = await getBranchesCollection();
    const result = await branches.updateOne(
      { _id: new ObjectId(id) },
      { $set: { status: 'inactive', updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ success: false, error: 'Branch not found' }, { status: 404 });
    }

    await auditAction(payload, 'DELETE_BRANCH', 'branch', id);

    return NextResponse.json({ success: true, message: 'Branch deactivated successfully' });
  } catch (error) {
    console.error('[Branches] DELETE/:id error:', error);
    return NextResponse.json({ success: false, error: 'Failed to deactivate branch' }, { status: 500 });
  }
}
