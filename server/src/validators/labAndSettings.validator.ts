import { z } from 'zod';
import { LAB_REQUEST_STATUSES } from '../models/LabRequest.model';
import { objectIdSchema } from './auth.validator';

export const createLabRequestSchema = z.object({
  patientId: objectIdSchema,
  doctorId: objectIdSchema,
  consultationId: objectIdSchema.nullable().optional(),
  admissionId: objectIdSchema.nullable().optional(),
  testName: z.string().trim().min(2, 'Test name is required').max(200),
  category: z.string().trim().max(80).optional().default('Pathology'),
  priority: z.enum(['Routine', 'Urgent']).optional().default('Routine'),
});

export const updateLabRequestSchema = z.object({
  status: z.enum(LAB_REQUEST_STATUSES),
  resultSummary: z.string().trim().max(2000).optional(),
});

export const updateSettingsSchema = z.object({
  hospitalName: z.string().trim().min(2).max(150).optional(),
  hospitalCode: z.string().trim().min(2).max(20).optional(),
  address: z.string().trim().min(3).max(500).optional(),
  phone: z.string().trim().min(5).max(30).optional(),
  email: z.string().trim().email().optional(),
  defaultTaxPercent: z.coerce.number().min(0).max(28).optional(),
  defaultConsultationFee: z.coerce.number().int().min(0).optional(),
});
