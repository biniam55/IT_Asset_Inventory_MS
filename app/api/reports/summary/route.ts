import { NextResponse, type NextRequest } from 'next/server';
import { ObjectId } from 'mongodb';
import { getAssetsCollection } from '@/lib/db/collections';
import { requireAuth } from '@/lib/auth/middleware';

export const dynamic = 'force-dynamic';

/**
 * GET /api/reports/summary
 * Asset counts broken down by category, branch, and overall totals.
 * Branch-scoped per the authenticated user's authorized branches.
 */
export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  try {
    const assets = await getAssetsCollection();

    // Build branch scope filter
    const branchScope: Record<string, unknown> = { isDeleted: { $ne: true } };
    if (payload.role !== 'super_admin') {
      const ids = [...payload.authorizedBranchIds];
      if (payload.primaryBranchId) ids.push(payload.primaryBranchId);
      branchScope.branchId = { $in: [...new Set(ids)].map((id) => new ObjectId(id)) };
    }

    const [byCategory, byBranch, byCondition, byStatus, totals] = await Promise.all([
      // Count by category
      assets
        .aggregate([
          { $match: branchScope },
          { $group: { _id: '$categoryCode', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ])
        .toArray(),

      // Count by branch (top 10)
      assets
        .aggregate([
          { $match: branchScope },
          { $group: { _id: { branchId: '$branchId', branchName: '$branchName' }, count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 20 },
        ])
        .toArray(),

      // Count by condition
      assets
        .aggregate([
          { $match: branchScope },
          { $group: { _id: '$condition', count: { $sum: 1 } } },
        ])
        .toArray(),

      // Count by inventory status
      assets
        .aggregate([
          { $match: branchScope },
          { $group: { _id: '$inventoryStatus', count: { $sum: 1 } } },
        ])
        .toArray(),

      // Total count
      assets.countDocuments(branchScope),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        totalAssets: totals,
        byCategory: byCategory.map((r) => ({
          categoryCode: r._id,
          count: r.count,
        })),
        byBranch: byBranch.map((r) => ({
          branchId: r._id.branchId.toString(),
          branchName: r._id.branchName,
          count: r.count,
        })),
        byCondition: byCondition.map((r) => ({
          condition: r._id,
          count: r.count,
        })),
        byStatus: byStatus.map((r) => ({
          status: r._id,
          count: r.count,
        })),
      },
    });
  } catch (error) {
    console.error('[GET /api/reports/summary]', error);
    return NextResponse.json({ success: false, error: 'Failed to generate summary' }, { status: 500 });
  }
}
