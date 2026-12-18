import type { ObjectId, OptionalId } from 'mongodb';
import type { UserRole } from '@/lib/constants/roles';
import type { UserStatus } from '@/lib/constants/conditions';

/**
 * Full user document as stored in MongoDB
 */
export interface UserDocument {
  _id: ObjectId;
  employeeId: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  /** Primary branch — required for branch_technician; used as default for others */
  primaryBranchId: ObjectId | null;
  primaryBranchName: string | null;
  /** All branches this user is authorized to access */
  authorizedBranchIds: ObjectId[];
  lastLogin: Date | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: ObjectId | null;
}

export type NewUserDocument = OptionalId<UserDocument>;

/**
 * Safe user object — passwordHash stripped, ObjectIds serialized to strings
 */
export interface UserDTO {
  id: string;
  employeeId: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  primaryBranchId: string | null;
  primaryBranchName: string | null;
  authorizedBranchIds: string[];
  lastLogin: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Payload embedded in the JWT token
 */
export interface JwtPayload {
  sub: string;              // userId
  email: string;
  role: UserRole;
  primaryBranchId: string | null;
  authorizedBranchIds: string[];
  iat?: number;
  exp?: number;
}

/**
 * Session object available throughout the app
 */
export interface AuthSession {
  user: UserDTO;
  token: string;
}
