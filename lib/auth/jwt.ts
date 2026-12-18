import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import type { JwtPayload } from '@/types/user.types';

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
const OFFLINE_SESSION_TTL = parseInt(
  process.env.OFFLINE_SESSION_TTL_SECONDS || '86400',
  10
);

if (!JWT_SECRET) {
  throw new Error('Environment variable JWT_SECRET is not set');
}

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(JWT_SECRET!);
}

function parseDuration(duration: string): number {
  const match = duration.match(/^(\d+)([smhd])$/);
  if (!match) throw new Error(`Invalid duration format: ${duration}`);
  const value = parseInt(match[1], 10);
  const unit = match[2];
  const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return value * multipliers[unit];
}

/**
 * Sign an access token with the user's claims.
 * TTL respects the OFFLINE_SESSION_TTL env var so a technician
 * can work offline for up to 24 h on a single auth.
 */
export async function signAccessToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): Promise<string> {
  const expSeconds = Math.max(parseDuration(JWT_EXPIRES_IN), OFFLINE_SESSION_TTL);

  return new SignJWT({ ...payload } as JWTPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${expSeconds}s`)
    .sign(getSecretKey());
}

/**
 * Sign a refresh token — longer-lived, used to get new access tokens.
 */
export async function signRefreshToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId, type: 'refresh' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(JWT_REFRESH_EXPIRES_IN)
    .sign(getSecretKey());
}

/**
 * Verify and decode an access token.
 * Returns null if the token is invalid or expired.
 */
export async function verifyAccessToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload as unknown as JwtPayload;
  } catch {
    return null;
  }
}

/**
 * Verify a refresh token. Returns the userId (sub) or null.
 */
export async function verifyRefreshToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (payload.type !== 'refresh') return null;
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

/**
 * Cookie name constants — centralised to avoid typos
 */
export const COOKIE_NAMES = {
  ACCESS_TOKEN: 'iam_access_token',
  REFRESH_TOKEN: 'iam_refresh_token',
} as const;

/**
 * Cookie options for access token
 */
export function getAccessTokenCookieOptions(maxAgeSeconds?: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSeconds ?? Math.max(parseDuration(JWT_EXPIRES_IN), OFFLINE_SESSION_TTL),
  };
}

/**
 * Cookie options for refresh token
 */
export function getRefreshTokenCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/api/auth',
    maxAge: parseDuration(JWT_REFRESH_EXPIRES_IN),
  };
}
