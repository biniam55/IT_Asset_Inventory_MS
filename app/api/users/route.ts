import { type NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
import { ObjectId } from 'mongodb';
import { requireRole } from '@/lib/auth/middleware';
import { getUsersCollection, getBranchesCollection } from '@/lib/db/collections';
import { CreateUserSchema } from '@/lib/validations/user.schema';
import { hashPassword } from '@/lib/auth/password';
import { auditAction } from '@/lib/services/auditService';
import { serializeDocument } from '@/lib/utils/serialize';
import { calculatePagination, getSkip } from '@/lib/utils/pagination';
import { USER_ROLES } from '@/lib/constants/roles';

// GET /api/users — List users (Super Admin only)
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireRole(request, USER_ROLES.SUPER_ADMIN);
    if (authResult instanceof NextResponse) return authResult;

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
    const limit = Math.min(100, parseInt(searchParams.get('limit') ?? '20', 10));
    const search = searchParams.get('search') ?? '';
    const role = searchParams.get('role') ?? '';
    const status = searchParams.get('status') ?? '';
    const branchId = searchParams.get('branchId') ?? '';

    const filter: Record<string, unknown> = {};
    if (search) {
      filter.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { employeeId: { $regex: search, $options: 'i' } },
      ];
    }
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (branchId) {
      filter.$or = [
        { primaryBranchId: new ObjectId(branchId) },
        { authorizedBranchIds: new ObjectId(branchId) },
      ];
    }

    const users = await getUsersCollection();
    const [items, total] = await Promise.all([
      users
        .find(filter, { projection: { passwordHash: 0 } })
        .sort({ createdAt: -1 })
        .skip(getSkip(page, limit))
        .limit(limit)
        .toArray(),
      users.countDocuments(filter),
    ]);

    return NextResponse.json({
      success: true,
      data: items.map((u) => serializeDocument(u as Record<string, unknown>)),
      pagination: calculatePagination({ page, limit }, total),
    });
  } catch (error) {
    console.error('[Users] GET error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch users' }, { status: 500 });
  }
}

// POST /api/users — Create user (Super Admin only)
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireRole(request, USER_ROLES.SUPER_ADMIN);
    if (authResult instanceof NextResponse) return authResult;
    const { payload } = authResult;

    const body = await request.json();
    const parsed = CreateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 422 }
      );
    }

    const data = parsed.data;

    // Check email uniqueness
    const users = await getUsersCollection();
    const existing = await users.findOne({ email: data.email.toLowerCase().trim() });
    if (existing) {
      return NextResponse.json(
        { success: false, error: 'A user with this email already exists' },
        { status: 409 }
      );
    }

    // Validate branch references
    const branches = await getBranchesCollection();
    const branchIds = [
      data.primaryBranchId,
      ...data.authorizedBranchIds,
    ].filter(Boolean) as string[];

    if (branchIds.length > 0) {
      const validBranches = await branches
        .find({ _id: { $in: branchIds.map((id) => new ObjectId(id)) } })
        .toArray();
      if (validBranches.length !== new Set(branchIds).size) {
        return NextResponse.json(
          { success: false, error: 'One or more branch IDs are invalid' },
          { status: 400 }
        );
      }
    }

    const passwordHash = await hashPassword(data.password);
    const now = new Date();

    // Find primary branch name snapshot
    let primaryBranchName: string | null = null;
    if (data.primaryBranchId) {
      const branch = await branches.findOne({ _id: new ObjectId(data.primaryBranchId) });
      primaryBranchName = branch?.name ?? null;
    }

    const newUser: import('@/types/user.types').NewUserDocument = {
      employeeId: data.employeeId.trim(),
      fullName: data.fullName.trim(),
      email: data.email.toLowerCase().trim(),
      passwordHash,
      role: data.role as import('@/types/user.types').UserDocument['role'],
      status: 'active' as const,
      primaryBranchId: data.primaryBranchId ? new ObjectId(data.primaryBranchId) : null,
      primaryBranchName,
      authorizedBranchIds: data.authorizedBranchIds.map((id) => new ObjectId(id)),
      lastLogin: null,
      createdAt: now,
      updatedAt: now,
      createdBy: new ObjectId(payload.sub),
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await users.insertOne(newUser as any);

    await auditAction(payload, 'CREATE_USER', 'user', result.insertedId.toString());

    const { passwordHash: _, ...created } = { ...newUser, _id: result.insertedId };
    return NextResponse.json(
      { success: true, data: serializeDocument(created as Record<string, unknown>) },
      { status: 201 }
    );
  } catch (error) {
    console.error('[Users] POST error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create user' }, { status: 500 });
  }
}
