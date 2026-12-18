import { type NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
import { ObjectId } from 'mongodb';
import { requireAuth, requireRole } from '@/lib/auth/middleware';
import { getDepartmentsCollection, getBranchesCollection } from '@/lib/db/collections';
import { CreateDepartmentSchema } from '@/lib/validations/branch.schema';
import { auditAction } from '@/lib/services/auditService';
import { serializeDocument } from '@/lib/utils/serialize';
import { USER_ROLES } from '@/lib/constants/roles';

// GET /api/departments
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(request);
    if (authResult instanceof NextResponse) return authResult;
    const { payload } = authResult;

    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get('branchId') ?? '';
    const search = searchParams.get('search') ?? '';
    const status = searchParams.get('status') ?? 'active';
    const all = searchParams.get('all') === 'true';

    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (branchId && ObjectId.isValid(branchId)) {
      filter.branchId = new ObjectId(branchId);
    }
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { divisionName: { $regex: search, $options: 'i' } },
      ];
    }

    // Restrict non-super-admins to their authorized branches
    if (payload.role !== USER_ROLES.SUPER_ADMIN) {
      const authorizedIds = [
        ...(payload.primaryBranchId ? [new ObjectId(payload.primaryBranchId)] : []),
        ...payload.authorizedBranchIds.map((id) => new ObjectId(id)),
      ];
      if (!branchId) {
        filter.branchId = { $in: authorizedIds };
      }
    }

    const departments = await getDepartmentsCollection();
    const items = await departments
      .find(filter)
      .sort({ branchName: 1, name: 1 })
      .limit(all ? 1000 : 200)
      .toArray();

    return NextResponse.json({
      success: true,
      data: items.map((d) => serializeDocument(d as Record<string, unknown>)),
    });
  } catch (error) {
    console.error('[Departments] GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch departments' }, { status: 500 });
  }
}

// POST /api/departments — Super Admin or IT Admin
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireRole(
      request,
      USER_ROLES.SUPER_ADMIN,
      USER_ROLES.IT_ADMIN
    );
    if (authResult instanceof NextResponse) return authResult;
    const { payload } = authResult;

    const body = await request.json();
    const parsed = CreateDepartmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 422 }
      );
    }

    const data = parsed.data;

    // Validate branch exists
    const branches = await getBranchesCollection();
    const branch = await branches.findOne({ _id: new ObjectId(data.branchId) });
    if (!branch) {
      return NextResponse.json({ success: false, error: 'Branch not found' }, { status: 400 });
    }

    const departments = await getDepartmentsCollection();

    // Check for duplicate department name in same branch
    const existing = await departments.findOne({
      branchId: new ObjectId(data.branchId),
      name: { $regex: `^${data.name.trim()}$`, $options: 'i' },
      divisionName: { $regex: `^${data.divisionName?.trim() ?? ''}$`, $options: 'i' },
    });
    if (existing) {
      return NextResponse.json(
        { success: false, error: 'A department with this name already exists in this branch' },
        { status: 409 }
      );
    }

    const now = new Date();
    const newDept: import('@/types/branch.types').NewDepartmentDocument = {
      branchId: new ObjectId(data.branchId),
      branchName: branch.name,
      name: data.name.trim(),
      divisionName: data.divisionName?.trim() ?? '',
      status: 'active' as const,
      createdAt: now,
      updatedAt: now,
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await departments.insertOne(newDept as any);

    await auditAction(payload, 'CREATE_DEPARTMENT', 'department', result.insertedId.toString(), {
      branchId: data.branchId,
    });

    return NextResponse.json(
      { success: true, data: serializeDocument({ ...newDept, _id: result.insertedId } as Record<string, unknown>) },
      { status: 201 }
    );
  } catch (error) {
    console.error('[Departments] POST error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create department' }, { status: 500 });
  }
}
