import { z } from 'zod';

export const CreateBranchSchema = z.object({
  code: z
    .string()
    .min(2, 'Branch code is required')
    .max(10, 'Code must be 10 characters or less')
    .regex(/^[A-Z0-9_-]+$/, 'Code must be uppercase letters, numbers, hyphens, or underscores'),
  name: z.string().min(2, 'Branch name is required').max(100),
  region: z.string().max(100).default(''),
  address: z.string().max(500).default(''),
});

export const UpdateBranchSchema = z.object({
  code: z
    .string()
    .min(2)
    .max(10)
    .regex(/^[A-Z0-9_-]+$/)
    .optional(),
  name: z.string().min(2).max(100).optional(),
  region: z.string().max(100).optional(),
  address: z.string().max(500).optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export const CreateDepartmentSchema = z.object({
  branchId: z.string().min(1, 'Branch is required'),
  name: z.string().min(2, 'Department name is required').max(100),
  divisionName: z.string().max(100).default(''),
});

export const UpdateDepartmentSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  divisionName: z.string().max(100).optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export type CreateBranchInput = z.infer<typeof CreateBranchSchema>;
export type UpdateBranchInput = z.infer<typeof UpdateBranchSchema>;
export type CreateDepartmentInput = z.infer<typeof CreateDepartmentSchema>;
export type UpdateDepartmentInput = z.infer<typeof UpdateDepartmentSchema>;
