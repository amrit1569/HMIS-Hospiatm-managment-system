import { z } from 'zod';
import { BED_TYPES } from '../models/Bed.model';
import { WARD_TYPES } from '../models/Ward.model';
import { objectIdSchema } from './auth.validator';

export const createWardSchema = z.object({
  name: z.string().trim().min(2, 'Ward name is required').max(100),
  type: z.enum(WARD_TYPES),
  floor: z.string().trim().min(1, 'Floor is required').max(50),
  dailyRate: z.coerce.number().int().min(0).default(150000),
  description: z.string().trim().max(500).optional().default(''),
});

export const createBedSchema = z.object({
  wardId: objectIdSchema,
  bedNumber: z.string().trim().min(1, 'Bed number is required').max(40).toUpperCase(),
  type: z.enum(BED_TYPES),
  status: z.enum(['Available', 'Cleaning', 'Maintenance']).optional().default('Available'),
  dailyRate: z.coerce.number().int().min(0).optional(),
  notes: z.string().trim().max(300).optional().default(''),
});

export const updateBedStatusSchema = z.object({
  status: z.enum(['Available', 'Cleaning', 'Maintenance']),
  notes: z.string().trim().max(300).optional(),
});

export const allocateBedSchema = z.object({
  admissionId: objectIdSchema,
});
