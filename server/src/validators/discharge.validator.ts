import { z } from 'zod';
import { DISCHARGE_FINAL_STATUSES } from '../models/Discharge.model';
import { objectIdSchema } from './auth.validator';

export const createDischargeSchema = z
  .object({
    admissionId: objectIdSchema,
    dischargeAt: z.coerce.date().optional(),
    diagnosis: z.string().trim().min(2, 'Final diagnosis is required').max(2000),
    summary: z.string().trim().min(5, 'Discharge summary is required').max(4000),
    advice: z.string().trim().min(2, 'Discharge advice is required').max(2000),
    followUp: z.string().trim().min(2, 'Follow-up details are required').max(1000),
    finalStatus: z.enum(DISCHARGE_FINAL_STATUSES).optional(),
    overrideUsed: z.boolean().optional().default(false),
    overrideReason: z.string().trim().max(1000).optional().default(''),
  })
  .refine(
    (data) => !data.overrideUsed || data.overrideReason.trim().length >= 5,
    {
      message: 'A clear override reason (at least 5 characters) is required when using Admin override',
      path: ['overrideReason'],
    }
  );
