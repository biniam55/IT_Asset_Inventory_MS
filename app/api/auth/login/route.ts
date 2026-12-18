import { type NextRequest, NextResponse } from 'next/server';
import { LoginSchema } from '@/lib/validations/user.schema';

export const dynamic = 'force-dynamic';
import { getUsersCollection } from '@/lib/db/collections';
import { verifyPassword } from '@/lib/auth/password';
import {
  signAccessToken,
  signRefreshToken,
  COOKIE_NAMES,
  getAccessTokenCookieOptions,
  getRefreshTokenCookieOptions,
} from '@/lib/auth/jwt';
import { writeAuditLog } from '@/lib/services/auditService';
import { serializeDocument } from '@/lib/utils/serialize';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate input
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid credentials format' },
        { status: 400 }
      );
    }
    const { email, password } = parsed.data;

    // Find user
    const users = await getUsersCollection();
    const user = await users.findOne({ email: email.toLowerCase().trim() });

    if (!user) {
      await writeAuditLog({
        action: 'LOGIN_FAILED',
        resourceType: 'user',
        metadata: { email },
        ipAddress: request.headers.get('x-forwarded-for') ?? undefined,
      });
      return NextResponse.json(
        { success: false, error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Check account status
    if (user.status !== 'active') {
      return NextResponse.json(
        { success: false, error: 'Your account is not active. Contact your administrator.' },
        { status: 403 }
      );
    }

    // Verify password
    const passwordValid = await verifyPassword(password, user.passwordHash);
    if (!passwordValid) {
      await writeAuditLog({
        userId: user._id.toString(),
        action: 'LOGIN_FAILED',
        resourceType: 'user',
        resourceId: user._id.toString(),
        ipAddress: request.headers.get('x-forwarded-for') ?? undefined,
      });
      return NextResponse.json(
        { success: false, error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Build token payload
    const tokenPayload = {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      primaryBranchId: user.primaryBranchId?.toString() ?? null,
      authorizedBranchIds: user.authorizedBranchIds.map((id) => id.toString()),
    };

    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken(tokenPayload),
      signRefreshToken(user._id.toString()),
    ]);

    // Update lastLogin
    await users.updateOne(
      { _id: user._id },
      { $set: { lastLogin: new Date(), updatedAt: new Date() } }
    );

    // Write audit log
    await writeAuditLog({
      userId: user._id.toString(),
      userSnapshot: { fullName: user.fullName, email: user.email, role: user.role },
      action: 'LOGIN',
      resourceType: 'user',
      resourceId: user._id.toString(),
      ipAddress: request.headers.get('x-forwarded-for') ?? undefined,
      userAgent: request.headers.get('user-agent') ?? undefined,
    });

    // Build safe user DTO (strip passwordHash)
    const { passwordHash: _, ...userDoc } = user;
    const userDTO = serializeDocument(userDoc);

    // Set cookies
    const response = NextResponse.json({
      success: true,
      data: { user: userDTO },
      message: 'Login successful',
    });

    response.cookies.set(COOKIE_NAMES.ACCESS_TOKEN, accessToken, getAccessTokenCookieOptions());
    response.cookies.set(COOKIE_NAMES.REFRESH_TOKEN, refreshToken, getRefreshTokenCookieOptions());

    return response;
  } catch (error) {
    console.error('[AUTH] Login error:', error);
    return NextResponse.json(
      { success: false, error: 'An unexpected error occurred' },
      { status: 500 }
    );
  }
}
