import { type NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth/middleware';
import { getUsersCollection } from '@/lib/db/collections';
import { ObjectId } from 'mongodb';
import { successResponse, notFoundResponse } from '@/lib/utils/response';
import { serializeDocument } from '@/lib/utils/serialize';
import { NextResponse } from 'next/server';

// This route reads cookies — must not be statically rendered
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(request);
    if (authResult instanceof NextResponse) return authResult;

    const { payload } = authResult;

    const users = await getUsersCollection();
    const user = await users.findOne(
      { _id: new ObjectId(payload.sub) },
      { projection: { passwordHash: 0 } }
    );

    if (!user) return notFoundResponse('User');

    return successResponse(serializeDocument(user as Record<string, unknown>));
  } catch (error) {
    console.error('[AUTH] /me error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch user' }, { status: 500 });
  }
}
