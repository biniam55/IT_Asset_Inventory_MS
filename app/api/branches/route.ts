import { type NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
import { ObjectId } from 'mongodb';
import { requireAuth, requireRole } from '@/lib/auth/middleware';
import { getBranchesCollection } from '@/lib/db/collections';
import { CreateBranchSchema } from '@/lib/validations/branch.schema';
import { auditAction } from '@/lib/services/auditService';
import { serializeDocument } from '@/lib/utils/serialize';
import { calculatePagination, getSkip } from '@/lib/utils/pagination';
import { USER_ROLES } from '@/lib/constants/roles';

// GET /api/branches — All authenticated users (filtered by authorization)
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(request);
    if (authResult instanceof NextResponse) return authResult;
    const { payload } = authResult;

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
    const limit = Math.min(200, parseInt(searchParams.get('limit') ?? '50', 10));
    const search = searchParams.get('search') ?? '';
    const status = searchParams.get('status') ?? 'active';
    const all = searchParams.get('all') === 'true'; // skip pagination for dropdowns

    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
        { region: { $regex: search, $options: 'i' } },
      ];
    }

    // Non-super-admins can only see their authorized branches
    if (payload.role !== USER_ROLES.SUPER_ADMIN) {
      const branchIds = [
        ...(payload.primaryBranchId ? [new ObjectId(payload.primaryBranchId)] : []),
        ...payload.authorizedBranchIds.map((id) => new ObjectId(id)),
      ];
      filter._id = { $in: branchIds };
    }

    const branches = await getBranchesCollection();

    if (all) {
      const items = await branches.find(filter).sort({ name: 1 }).toArray();
      return NextResponse.json({
        success: true,
        data: items.map((b) => serializeDocument(b as Record<string, unknown>)),
      });
    }

    const [items, total] = await Promise.all([
      branches
        .find(filter)
        .sort({ name: 1 })
        .skip(getSkip(page, limit))
        .limit(limit)
        .toArray(),
      branches.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      data: items.map((b) => serializeDocument(b as Record<string, unknown>)),
      pagination: calculatePagination({ page, limit }, total),
    });
  } catch (error) {
    console.error('[Branches] GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch branches' }, { status: 500 });
  }
}

// POST /api/branches — Super Admin only
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireRole(request, USER_ROLES.SUPER_ADMIN);
    if (authResult instanceof NextResponse) return authResult;
    const { payload } = authResult;

    const body = await request.json();
    const parsed = CreateBranchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 422 }
      );
    }

    const data = parsed.data;
    const branches = await getBranchesCollection();

    // Check code uniqueness
    const existing = await branches.findOne({ code: data.code.toUpperCase() });
    if (existing) {
      return NextResponse.json(
        { success: false, error: `Branch code '${data.code}' is already in use` },
        { status: 409 }
      );
    }

    const now = new Date();
    const newBranch: import('@/types/branch.types').NewBranchDocument = {
      code: data.code.toUpperCase(),
      name: data.name.trim(),
      region: data.region?.trim() ?? '',
      address: data.address?.trim() ?? '',
      status: 'active' as const,
      createdAt: now,
      updatedAt: now,
      createdBy: new ObjectId(payload.sub),
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await branches.insertOne(newBranch as any);

    await auditAction(payload, 'CREATE_BRANCH', 'branch', result.insertedId.toString());

    return NextResponse.json(
      { success: true, data: serializeDocument({ ...newBranch, _id: result.insertedId } as Record<string, unknown>) },
      { status: 201 }
    );
  } catch (error) {
    console.error('[Branches] POST error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create branch' }, { status: 500 });
  }
}
