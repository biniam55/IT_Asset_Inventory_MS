import { type NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAuth, requireRole } from '@/lib/auth/middleware';
import { getDepartmentsCollection } from '@/lib/db/collections';
import { UpdateDepartmentSchema } from '@/lib/validations/branch.schema';

export const dynamic = 'force-dynamic';
import { auditAction } from '@/lib/services/auditService';
import { serializeDocument } from '@/lib/utils/serialize';
import { USER_ROLES } from '@/lib/constants/roles';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const authResult = await requireAuth(request);
    if (authResult instanceof NextResponse) return authResult;

    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid department ID' }, { status: 400 });
    }

    const departments = await getDepartmentsCollection();
    const dept = await departments.findOne({ _id: new ObjectId(id) });
    if (!dept) return NextResponse.json({ success: false, error: 'Department not found' }, { status: 404 });

    return NextResponse.json({ success: true, data: serializeDocument(dept as Record<string, unknown>) });
  } catch (error) {
    console.error('[Departments] GET/:id error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch department' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const authResult = await requireRole(request, USER_ROLES.SUPER_ADMIN, USER_ROLES.IT_ADMIN);
    if (authResult instanceof NextResponse) return authResult;
    const { payload } = authResult;

    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid department ID' }, { status: 400 });
    }

    const body = await request.json();
    const parsed = UpdateDepartmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 422 }
      );
    }

    const departments = await getDepartmentsCollection();
    const existing = await departments.findOne({ _id: new ObjectId(id) });
    if (!existing) return NextResponse.json({ success: false, error: 'Department not found' }, { status: 404 });

    const updateFields: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.name) updateFields.name = parsed.data.name.trim();
    if (parsed.data.divisionName !== undefined) updateFields.divisionName = parsed.data.divisionName.trim();
    if (parsed.data.status) updateFields.status = parsed.data.status;

    await departments.updateOne({ _id: new ObjectId(id) }, { $set: updateFields });

    await auditAction(payload, 'UPDATE_DEPARTMENT', 'department', id);

    const updated = await departments.findOne({ _id: new ObjectId(id) });
    return NextResponse.json({ success: true, data: serializeDocument(updated as Record<string, unknown>) });
  } catch (error) {
    console.error('[Departments] PATCH/:id error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update department' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const authResult = await requireRole(request, USER_ROLES.SUPER_ADMIN);
    if (authResult instanceof NextResponse) return authResult;
    const { payload } = authResult;

    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid department ID' }, { status: 400 });
    }

    const departments = await getDepartmentsCollection();
    const result = await departments.updateOne(
      { _id: new ObjectId(id) },
      { $set: { status: 'inactive', updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) return NextResponse.json({ success: false, error: 'Department not found' }, { status: 404 });

    await auditAction(payload, 'DELETE_DEPARTMENT', 'department', id);

    return NextResponse.json({ success: true, message: 'Department deactivated successfully' });
  } catch (error) {
    console.error('[Departments] DELETE/:id error:', error);
    return NextResponse.json({ success: false, error: 'Failed to deactivate department' }, { status: 500 });
  }
}
