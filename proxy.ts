import { NextResponse, type NextRequest } from 'next/server';
import { verifyAccessToken, COOKIE_NAMES } from '@/lib/auth/jwt';

/**
 * Routes that do NOT require authentication
 */
const PUBLIC_ROUTES = [
  '/login',
  '/api/auth/login',
  '/api/auth/refresh',
];

/**
 * Routes that are always accessible regardless of auth status
 */
const STATIC_PATHS = ['/_next', '/favicon.ico', '/icons', '/manifest.json', '/sw.js'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always allow static assets and Next.js internals
  if (STATIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Always allow public routes
  if (PUBLIC_ROUTES.some((r) => pathname === r || pathname.startsWith(r))) {
    return NextResponse.next();
  }

  // Check for access token
  const token = request.cookies.get(COOKIE_NAMES.ACCESS_TOKEN)?.value;

  if (!token) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      );
    }
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Verify token
  const payload = await verifyAccessToken(token);
  if (!payload) {
    const refreshToken = request.cookies.get(COOKIE_NAMES.REFRESH_TOKEN)?.value;
    if (refreshToken && !pathname.startsWith('/api/')) {
      const refreshUrl = new URL('/api/auth/refresh', request.url);
      return NextResponse.redirect(refreshUrl);
    }

    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { success: false, error: 'Session expired. Please log in again.' },
        { status: 401 }
      );
    }
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    loginUrl.searchParams.set('expired', '1');
    return NextResponse.redirect(loginUrl);
  }

  // Inject user info as request headers for downstream use
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-user-id', payload.sub);
  requestHeaders.set('x-user-role', payload.role);
  requestHeaders.set('x-user-email', payload.email);
  if (payload.primaryBranchId) {
    requestHeaders.set('x-user-branch', payload.primaryBranchId);
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
