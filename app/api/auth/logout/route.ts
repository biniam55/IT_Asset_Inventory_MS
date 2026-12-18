import { type NextRequest, NextResponse } from 'next/server';
import { COOKIE_NAMES } from '@/lib/auth/jwt';

export const dynamic = 'force-dynamic';
import { getAuthPayload } from '@/lib/auth/middleware';
import { writeAuditLog } from '@/lib/services/auditService';

export async function POST(request: NextRequest) {
  try {
    const payload = await getAuthPayload(request);

    if (payload) {
      await writeAuditLog({
        userId: payload.sub,
        userSnapshot: { fullName: payload.email, email: payload.email, role: payload.role },
        action: 'LOGOUT',
        resourceType: 'user',
        resourceId: payload.sub,
        ipAddress: request.headers.get('x-forwarded-for') ?? undefined,
      });
    }

    const response = NextResponse.json({
      success: true,
      message: 'Logged out successfully',
    });

    // Clear both cookies
    response.cookies.set(COOKIE_NAMES.ACCESS_TOKEN, '', {
      httpOnly: true,
      path: '/',
      maxAge: 0,
    });
    response.cookies.set(COOKIE_NAMES.REFRESH_TOKEN, '', {
      httpOnly: true,
      path: '/api/auth',
      maxAge: 0,
    });

    return response;
  } catch (error) {
    console.error('[AUTH] Logout error:', error);
    return NextResponse.json({ success: false, error: 'Logout failed' }, { status: 500 });
  }
}
