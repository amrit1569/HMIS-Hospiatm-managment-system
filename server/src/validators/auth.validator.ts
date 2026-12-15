import { z } from 'zod';
import { USER_ROLES } from '../config/permissions';

export const objectIdRegex = /^[0-9a-fA-F]{24}$/;
export const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid ID format');

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  role: z.enum(USER_ROLES),
  doctorId: objectIdSchema.nullable().optional(),
  active: z.boolean().optional().default(true),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(USER_ROLES).optional(),
  doctorId: objectIdSchema.nullable().optional(),
  active: z.boolean().optional(),
  password: z.string().min(8).max(100).optional(),
});
