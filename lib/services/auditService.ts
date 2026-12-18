import { ObjectId } from 'mongodb';
import { getAuditLogsCollection, getBranchesCollection, getUsersCollection } from '@/lib/db/collections';
import type { JwtPayload } from '@/types/user.types';

export type AuditAction =
  | 'login'
  | 'login_failed'
  | 'logout'
  | 'create'
  | 'update'
  | 'delete'
  | 'soft_delete'
  | 'bulk_import'
  | 'sync_submit'
  | 'conflict_resolve';

export interface AuditEntryInput {
  action: AuditAction;
  resourceType: 'asset' | 'user' | 'branch' | 'department' | 'inventory_session' | 'sync_operation';
  resourceId?: string | ObjectId | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  branchId?: string | ObjectId | null;
}

/**
 * Resolve the branch name for an audit entry.
 * Kept separate so failures never break the mutation that triggered the log.
 */
async function resolveBranchName(branchId: ObjectId | null): Promise<string | null> {
  if (!branchId) return null;
  try {
    const branches = await getBranchesCollection();
    const branch = await branches.findOne({ _id: branchId }, { projection: { name: 1 } });
    return branch?.name ?? null;
  } catch {
    return null;
  }
}

/**
 * Resolve the acting user's full name for display in the audit timeline.
 */
async function resolveUserFullName(userId: ObjectId): Promise<string | null> {
  try {
    const users = await getUsersCollection();
    const user = await users.findOne({ _id: userId }, { projection: { fullName: 1 } });
    return user?.fullName ?? null;
  } catch {
    return null;
  }
}

/**
 * Write an immutable audit log entry.
 * 
 * Fire-and-forget by design: audit failures are logged to console but never
 * propagate to the caller, so a broken audit write can't fail a user mutation.
 * If you need guaranteed delivery for a specific action, await the result.
 */
export async function logAction(
  auth: JwtPayload,
  entry: AuditEntryInput
): Promise<void> {
  try {
    const logs = await getAuditLogsCollection();

    const branchObjectId = entry.branchId
      ? (entry.branchId instanceof ObjectId ? entry.branchId : new ObjectId(entry.branchId))
      : null;

    const [branchName, userFullName] = await Promise.all([
      resolveBranchName(branchObjectId),
      resolveUserFullName(new ObjectId(auth.sub)),
    ]);

    await logs.insertOne({
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId
        ? (entry.resourceId instanceof ObjectId ? entry.resourceId : new ObjectId(entry.resourceId))
        : null,
      userId: new ObjectId(auth.sub),
      userFullName,
      branchId: branchObjectId,
      branchName,
      before: entry.before ?? null,
      after: entry.after ?? null,
      metadata: entry.metadata ?? null,
      timestamp: new Date(),
      ipAddress: null,
    });
  } catch (error) {
    // Audit is best-effort — never fail the mutation because of it
    console.error('[auditService] Failed to write audit log:', error);
  }
}

/**
 * Serialize a MongoDB document for audit storage — strips ObjectIds to strings
 * and keeps only whitelisted top-level fields to avoid unbounded payloads.
 */
export function toAuditSnapshot(
  doc: Record<string, unknown>,
  fields?: string[]
): Record<string, unknown> {
  const snapshot: Record<string, unknown> = {};
  const keys = fields ?? Object.keys(doc);

  for (const key of keys) {
    const value = doc[key];
    if (value instanceof ObjectId) {
      snapshot[key] = value.toString();
    } else if (value instanceof Date) {
      snapshot[key] = value.toISOString();
    } else if (value && typeof value === 'object' && !Array.isArray(value) && key === 'details') {
      // details subdocument is safe to store as-is (plain JSON values)
      snapshot[key] = value;
    } else if (
      value === null ||
      value === undefined ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      Array.isArray(value)
    ) {
      snapshot[key] = value;
    }
    // skip functions, symbols, and other non-serializable values
  }

  return snapshot;
}

// ─── Pre-auth variant (login / logout) ────────────────────────────────────────

export interface WriteAuditLogInput {
  userId?: string;
  userSnapshot?: { fullName?: string; email?: string; role?: string };
  action: string;                  // e.g. 'LOGIN', 'LOGIN_FAILED', 'LOGOUT'
  resourceType: string;            // 'user' for auth events
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Low-level audit writer used by auth routes where no JWT is available yet
 * (login) or the token is about to be cleared (logout).
 * Normalizes action names to the lowercase convention used by the UI.
 */
export async function writeAuditLog(input: WriteAuditLogInput): Promise<void> {
  try {
    const logs = await getAuditLogsCollection();

    const action = input.action.toLowerCase() as string;
    const userId = input.userId && ObjectId.isValid(input.userId)
      ? new ObjectId(input.userId)
      : null;

    // Resolve display name from snapshot first, fall back to user lookup
    let userFullName = input.userSnapshot?.fullName ?? null;
    if (!userFullName && userId) {
      userFullName = await resolveUserFullName(userId);
    }

    await logs.insertOne({
      action,
      resourceType: input.resourceType,
      resourceId: input.resourceId && ObjectId.isValid(input.resourceId)
        ? new ObjectId(input.resourceId)
        : null,
      userId,
      userFullName,
      branchId: null,
      branchName: null,
      before: null,
      after: null,
      metadata: {
        ...(input.metadata ?? {}),
        ...(input.userAgent ? { userAgent: input.userAgent } : {}),
        ...(input.userSnapshot?.email ? { email: input.userSnapshot.email } : {}),
        ...(input.userSnapshot?.role ? { role: input.userSnapshot.role } : {}),
      },
      timestamp: new Date(),
      ipAddress: input.ipAddress ?? null,
    });
  } catch (error) {
    // Audit is best-effort — never fail auth flows because of it
    console.error('[auditService] writeAuditLog failed:', error);
  }
}

// ─── Unified mutation variant (auditAction) ───────────────────────────────────

const ACTION_VERB_MAP: Record<string, AuditAction> = {
  create: 'create',
  update: 'update',
  delete: 'soft_delete',   // all deletes in this system are soft-deactivations
  login: 'login',
  logout: 'logout',
};

export interface AuditActionOptions {
  branchId?: string | ObjectId;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  /** Accepts the legacy `changes: { before, after }` shape */
  changes?: { before?: Record<string, unknown>; after?: Record<string, unknown> };
}

/**
 * Normalize an UPPERCASE prefixed action like 'CREATE_USER' or 'UPDATE_BRANCH'
 * into the canonical lowercase verb used by the audit UI.
 */
function normalizeAction(raw: string): AuditAction {
  const verb = raw.split('_')[0].toLowerCase();
  return ACTION_VERB_MAP[verb] ?? 'update';
}

/**
 * Unified audit entry point for authenticated mutation routes.
 * 
 * Accepts the legacy call shape used across the users / branches / departments
 * routes: auditAction(payload, 'CREATE_BRANCH', 'branch', id, { branchId }).
 * The 5th argument also recognizes `changes: { before, after }`.
 */
export async function auditAction(
  payload: JwtPayload,
  action: string,
  resourceType:
    | 'asset' | 'user' | 'branch' | 'department'
    | 'inventory_session' | 'sync_operation' | string,
  resourceId?: string,
  options?: AuditActionOptions
): Promise<void> {
  const before = options?.before ?? options?.changes?.before ?? null;
  const after = options?.after ?? options?.changes?.after ?? null;
  const metadata = options?.metadata ??
    (options?.changes && !options.metadata
      ? null
      : null);

  await logAction(payload, {
    action: normalizeAction(action),
    resourceType: resourceType as AuditEntryInput['resourceType'],
    resourceId: resourceId ?? null,
    before: before && Object.keys(before).length > 0 ? before : null,
    after: after && Object.keys(after).length > 0 ? after : null,
    branchId: options?.branchId ?? null,
    metadata,
  });
}
