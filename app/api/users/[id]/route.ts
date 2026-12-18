import { type NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireRole, requireAuth } from '@/lib/auth/middleware';
import { getUsersCollection, getBranchesCollection } from '@/lib/db/collections';
import { UpdateUserSchema, ChangePasswordSchema } from '@/lib/validations/user.schema';

export const dynamic = 'force-dynamic';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { auditAction } from '@/lib/services/auditService';
import { serializeDocument } from '@/lib/utils/serialize';
import { USER_ROLES } from '@/lib/constants/roles';

type RouteContext = { params: Promise<{ id: string }> };

// GET /api/users/[id]
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const authResult = await requireAuth(request);
    if (authResult instanceof NextResponse) return authResult;
    const { payload } = authResult;

    const { id } = await context.params;

    // Users can view their own profile; Super Admins can view anyone
    if (payload.sub !== id && payload.role !== USER_ROLES.SUPER_ADMIN) {
      return NextResponse.json({ success: false, error: 'Insufficient permissions' }, { status: 403 });
    }

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid user ID' }, { status: 400 });
    }

    const users = await getUsersCollection();
    const user = await users.findOne(
      { _id: new ObjectId(id) },
      { projection: { passwordHash: 0 } }
    );

    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: serializeDocument(user as Record<string, unknown>) });
  } catch (error) {
    console.error('[Users] GET/:id error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch user' }, { status: 500 });
  }
}

// PATCH /api/users/[id]
export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const authResult = await requireRole(request, USER_ROLES.SUPER_ADMIN);
    if (authResult instanceof NextResponse) return authResult;
    const { payload } = authResult;

    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid user ID' }, { status: 400 });
    }

    const body = await request.json();
    const parsed = UpdateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 422 }
      );
    }

    const data = parsed.data;
    const users = await getUsersCollection();
    const existing = await users.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    // Check email uniqueness if changing email
    if (data.email && data.email !== existing.email) {
      const emailTaken = await users.findOne({ email: data.email.toLowerCase().trim() });
      if (emailTaken) {
        return NextResponse.json({ success: false, error: 'Email already in use' }, { status: 409 });
      }
    }

    // Build branch name snapshot if primaryBranchId is changing
    let primaryBranchName = existing.primaryBranchName;
    if (data.primaryBranchId !== undefined) {
      if (data.primaryBranchId) {
        const branches = await getBranchesCollection();
        const branch = await branches.findOne({ _id: new ObjectId(data.primaryBranchId) });
        primaryBranchName = branch?.name ?? null;
      } else {
        primaryBranchName = null;
      }
    }

    const updateFields: Record<string, unknown> = {
      updatedAt: new Date(),
      primaryBranchName,
    };

    if (data.employeeId) updateFields.employeeId = data.employeeId.trim();
    if (data.fullName) updateFields.fullName = data.fullName.trim();
    if (data.email) updateFields.email = data.email.toLowerCase().trim();
    if (data.role) updateFields.role = data.role;
    if (data.status) updateFields.status = data.status;
    if (data.primaryBranchId !== undefined) {
      updateFields.primaryBranchId = data.primaryBranchId ? new ObjectId(data.primaryBranchId) : null;
    }
    if (data.authorizedBranchIds !== undefined) {
      updateFields.authorizedBranchIds = data.authorizedBranchIds.map((bid) => new ObjectId(bid));
    }

    await users.updateOne({ _id: new ObjectId(id) }, { $set: updateFields });

    await auditAction(payload, 'UPDATE_USER', 'user', id, {
      changes: { before: serializeDocument(existing as Record<string, unknown>), after: updateFields },
    });

    const updated = await users.findOne({ _id: new ObjectId(id) }, { projection: { passwordHash: 0 } });
    return NextResponse.json({ success: true, data: serializeDocument(updated as Record<string, unknown>) });
  } catch (error) {
    console.error('[Users] PATCH/:id error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update user' }, { status: 500 });
  }
}

// DELETE /api/users/[id] — Soft delete (deactivate)
export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const authResult = await requireRole(request, USER_ROLES.SUPER_ADMIN);
    if (authResult instanceof NextResponse) return authResult;
    const { payload } = authResult;

    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, error: 'Invalid user ID' }, { status: 400 });
    }

    // Prevent self-deletion
    if (payload.sub === id) {
      return NextResponse.json({ success: false, error: 'You cannot deactivate your own account' }, { status: 400 });
    }

    const users = await getUsersCollection();
    const result = await users.updateOne(
      { _id: new ObjectId(id) },
      { $set: { status: 'inactive', updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    await auditAction(payload, 'DELETE_USER', 'user', id);

    return NextResponse.json({ success: true, message: 'User deactivated successfully' });
  } catch (error) {
    console.error('[Users] DELETE/:id error:', error);
    return NextResponse.json({ success: false, error: 'Failed to deactivate user' }, { status: 500 });
  }
}
