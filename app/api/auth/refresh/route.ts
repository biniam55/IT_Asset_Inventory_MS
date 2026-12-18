import { type NextRequest, NextResponse } from 'next/server';
import {
  verifyRefreshToken,
  signAccessToken,
  signRefreshToken,
  COOKIE_NAMES,
  getAccessTokenCookieOptions,
  getRefreshTokenCookieOptions,
} from '@/lib/auth/jwt';
import { getUsersCollection } from '@/lib/db/collections';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const refreshToken = request.cookies.get(COOKIE_NAMES.REFRESH_TOKEN)?.value;

    if (!refreshToken) {
      return NextResponse.json(
        { success: false, error: 'No refresh token provided' },
        { status: 401 }
      );
    }

    const userId = await verifyRefreshToken(refreshToken);
    if (!userId) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired refresh token' },
        { status: 401 }
      );
    }

    const { ObjectId } = await import('mongodb');
    const users = await getUsersCollection();
    const user = await users.findOne({ _id: new ObjectId(userId) });

    if (!user || user.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'User not found or inactive' },
        { status: 401 }
      );
    }

    const tokenPayload = {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      primaryBranchId: user.primaryBranchId?.toString() ?? null,
      authorizedBranchIds: user.authorizedBranchIds.map((id) => id.toString()),
    };

    const [newAccessToken, newRefreshToken] = await Promise.all([
      signAccessToken(tokenPayload),
      signRefreshToken(user._id.toString()),
    ]);

    const response = NextResponse.json({ success: true, message: 'Token refreshed' });
    response.cookies.set(COOKIE_NAMES.ACCESS_TOKEN, newAccessToken, getAccessTokenCookieOptions());
    response.cookies.set(COOKIE_NAMES.REFRESH_TOKEN, newRefreshToken, getRefreshTokenCookieOptions());

    return response;
  } catch (error) {
    console.error('[AUTH] Refresh error:', error);
    return NextResponse.json({ success: false, error: 'Token refresh failed' }, { status: 500 });
  }
}
