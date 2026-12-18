import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { verifyAccessToken, COOKIE_NAMES } from './jwt';
import type { JwtPayload } from '@/types/user.types';
import type { UserRole } from '@/lib/constants/roles';

/**
 * Extract and verify the JWT from the request cookies.
 * Returns the decoded payload or null if missing / invalid.
 */
export async function getAuthPayload(request?: NextRequest): Promise<JwtPayload | null> {
  let token: string | undefined;

  if (request) {
    // Route handler context — read from request directly
    token = request.cookies.get(COOKIE_NAMES.ACCESS_TOKEN)?.value;
  } else {
    // Server component or server action context
    const cookieStore = await cookies();
    token = cookieStore.get(COOKIE_NAMES.ACCESS_TOKEN)?.value;
  }

  if (!token) return null;
  return verifyAccessToken(token);
}

/**
 * Require authentication. Returns the payload or a 401 response.
 */
export async function requireAuth(
  request: NextRequest
): Promise<{ payload: JwtPayload } | NextResponse> {
  const payload = await getAuthPayload(request);
  if (!payload) {
    return NextResponse.json(
      { success: false, error: 'Authentication required' },
      { status: 401 }
    );
  }
  return { payload };
}

/**
 * Require a specific role (or one of several roles).
 */
export async function requireRole(
  request: NextRequest,
  ...allowedRoles: UserRole[]
): Promise<{ payload: JwtPayload } | NextResponse> {
  const result = await requireAuth(request);
  if (result instanceof NextResponse) return result;

  const { payload } = result;
  if (!allowedRoles.includes(payload.role as UserRole)) {
    return NextResponse.json(
      { success: false, error: 'Insufficient permissions' },
      { status: 403 }
    );
  }
  return { payload };
}

/**
 * Require that the user has access to the requested branch.
 * Super admins bypass this check.
 */
export function requireBranchAccess(
  payload: JwtPayload,
  branchId: string
): boolean {
  if (payload.role === 'super_admin') return true;
  return payload.authorizedBranchIds.includes(branchId) ||
    payload.primaryBranchId === branchId;
}

/**
 * Returns a 403 response if the user does not have branch access.
 */
export function enforceBranchAccess(
  payload: JwtPayload,
  branchId: string
): NextResponse | null {
  if (!requireBranchAccess(payload, branchId)) {
    return NextResponse.json(
      { success: false, error: 'Access to this branch is not authorized' },
      { status: 403 }
    );
  }
  return null;
}
