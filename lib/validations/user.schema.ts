import { z } from 'zod';
import { USER_ROLES } from '@/lib/constants/roles';
import { USER_STATUSES } from '@/lib/constants/conditions';

const roles = Object.values(USER_ROLES) as [string, ...string[]];
const statuses = Object.values(USER_STATUSES) as [string, ...string[]];

export const CreateUserSchema = z.object({
  employeeId: z.string().min(1, 'Employee ID is required').max(50),
  fullName: z.string().min(2, 'Full name is required').max(100),
  email: z.string().email('Valid email is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  role: z.enum(roles as [string, ...string[]]),
  primaryBranchId: z.string().nullable().default(null),
  authorizedBranchIds: z.array(z.string()).default([]),
});

export const UpdateUserSchema = z.object({
  employeeId: z.string().min(1).max(50).optional(),
  fullName: z.string().min(2).max(100).optional(),
  email: z.string().email().optional(),
  role: z.enum(roles as [string, ...string[]]).optional(),
  status: z.enum(statuses as [string, ...string[]]).optional(),
  primaryBranchId: z.string().nullable().optional(),
  authorizedBranchIds: z.array(z.string()).optional(),
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const LoginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export type CreateUserInput = z.infer<typeof CreateUserSchema>;
export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
