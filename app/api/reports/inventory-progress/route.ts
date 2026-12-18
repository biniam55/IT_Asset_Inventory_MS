import { NextResponse, type NextRequest } from 'next/server';
import { ObjectId } from 'mongodb';
import { getInventorySessionsCollection, getAssetsCollection } from '@/lib/db/collections';
import { requireAuth } from '@/lib/auth/middleware';

export const dynamic = 'force-dynamic';

/**
 * GET /api/reports/inventory-progress
 * Per-session inventory progress: target vs collected, % complete.
 * Optionally filtered by ?year=2026
 */
export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  const { searchParams } = new URL(request.url);
  const year = searchParams.get('year') ? parseInt(searchParams.get('year')!, 10) : null;

  try {
    const sessions = await getInventorySessionsCollection();
    const assets = await getAssetsCollection();

    // Branch scope
    const sessionFilter: Record<string, unknown> = {};
    if (payload.role !== 'super_admin') {
      const ids = [...payload.authorizedBranchIds];
      if (payload.primaryBranchId) ids.push(payload.primaryBranchId);
      sessionFilter.branchId = { $in: [...new Set(ids)].map((id) => new ObjectId(id)) };
    }
    if (year) sessionFilter.year = year;

    const allSessions = await sessions
      .find(sessionFilter)
      .sort({ startDate: -1 })
      .limit(50)
      .toArray();

    // For each session, count actual assets collected
    const results = await Promise.all(
      allSessions.map(async (session) => {
        const collected = await assets.countDocuments({
          inventorySessionId: session._id,
          isDeleted: { $ne: true },
        });

        // Keep collectedCount in sync with actual count
        const target = session.targetAssetCount || 0;
        const pct = target > 0 ? Math.min(100, Math.round((collected / target) * 100)) : null;

        return {
          id: session._id.toString(),
          name: session.name,
          year: session.year,
          branchId: session.branchId.toString(),
          branchName: session.branchName,
          status: session.status,
          startDate: session.startDate.toISOString(),
          endDate: session.endDate ? session.endDate.toISOString() : null,
          targetAssetCount: target,
          collectedCount: collected,
          completionPercent: pct,
        };
      })
    );

    return NextResponse.json({ success: true, data: results });
  } catch (error) {
    console.error('[GET /api/reports/inventory-progress]', error);
    return NextResponse.json({ success: false, error: 'Failed to generate progress report' }, { status: 500 });
  }
}
