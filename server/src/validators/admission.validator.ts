import { z } from 'zod';
import { objectIdSchema } from './auth.validator';

export const createAdmissionSchema = z.object({
  patientId: objectIdSchema,
  doctorId: objectIdSchema,
  department: z.string().trim().min(2, 'Department is required').max(80),
  bedId: objectIdSchema,
  admissionAt: z.coerce.date().optional(),
  admissionReason: z.string().trim().min(3, 'Admission reason is required').max(1000),
});

export const addNursingNoteSchema = z.object({
  note: z.string().trim().min(2, 'Nursing note cannot be empty').max(2000),
  vitalsSummary: z.string().trim().max(300).optional().default(''),
});
