import { NextResponse, type NextRequest } from 'next/server';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { getAuditLogsCollection } from '@/lib/db/collections';
import { requireAuth } from '@/lib/auth/middleware';

export const dynamic = 'force-dynamic';

const FilterSchema = z.object({
  page:         z.coerce.number().int().min(1).default(1),
  limit:        z.coerce.number().int().min(1).max(200).default(50),
  userId:       z.string().optional(),
  branchId:     z.string().optional(),
  resourceType: z.string().optional(),
  resourceId:   z.string().optional(),
  action:       z.string().optional(),
  dateFrom:     z.string().optional(),
  dateTo:       z.string().optional(),
});

/**
 * GET /api/audit-logs
 * Paginated audit log with filters.
 * Only super_admin can access.
 */
export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  if (payload.role !== 'super_admin') {
    return NextResponse.json({ success: false, error: 'Insufficient permissions' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const parseResult = FilterSchema.safeParse(Object.fromEntries(searchParams.entries()));

  if (!parseResult.success) {
    return NextResponse.json(
      { success: false, error: 'Invalid parameters', details: parseResult.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const filters = parseResult.data;

  try {
    const logs = await getAuditLogsCollection();
    const mongoFilter: Record<string, unknown> = {};

    if (filters.userId) mongoFilter.userId = new ObjectId(filters.userId);
    if (filters.branchId) mongoFilter.branchId = new ObjectId(filters.branchId);
    if (filters.resourceType) mongoFilter.resourceType = filters.resourceType;
    if (filters.resourceId) mongoFilter.resourceId = new ObjectId(filters.resourceId);
    if (filters.action) mongoFilter.action = filters.action;

    if (filters.dateFrom || filters.dateTo) {
      const dateFilter: Record<string, Date> = {};
      if (filters.dateFrom) dateFilter.$gte = new Date(filters.dateFrom);
      if (filters.dateTo) dateFilter.$lte = new Date(filters.dateTo);
      mongoFilter.timestamp = dateFilter;
    }

    const skip = (filters.page - 1) * filters.limit;

    const [results, totalCount] = await Promise.all([
      logs.find(mongoFilter).sort({ timestamp: -1 }).skip(skip).limit(filters.limit).toArray(),
      logs.countDocuments(mongoFilter),
    ]);

    const data = results.map((log) => ({
      id:           log._id.toString(),
      action:       log.action,
      resourceType: log.resourceType,
      resourceId:   log.resourceId?.toString() ?? null,
      userId:       log.userId?.toString() ?? null,
      userFullName: log.userFullName ?? null,
      branchId:     log.branchId?.toString() ?? null,
      branchName:   log.branchName ?? null,
      before:       log.before ?? null,
      after:        log.after ?? null,
      metadata:     log.metadata ?? null,
      timestamp:    log.timestamp instanceof Date ? log.timestamp.toISOString() : log.timestamp,
      ipAddress:    log.ipAddress ?? null,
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
    console.error('[GET /api/audit-logs]', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch audit logs' }, { status: 500 });
  }
}

/**
 * POST /api/audit-logs
 * Write a new audit log entry. Called internally by API routes.
 */
export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ success: false, error: 'Invalid JSON' }, { status: 400 });
  }

  const entry = body as Record<string, unknown>;

  try {
    const logs = await getAuditLogsCollection();
    await logs.insertOne({
      ...entry,
      userId: new ObjectId(payload.sub),
      timestamp: new Date(),
    });
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error('[POST /api/audit-logs]', error);
    return NextResponse.json({ success: false, error: 'Failed to write audit log' }, { status: 500 });
  }
}
