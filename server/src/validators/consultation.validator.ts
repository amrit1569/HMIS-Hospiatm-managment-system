import { z } from 'zod';
import { objectIdSchema } from './auth.validator';

const prescriptionItemSchema = z.object({
  medicineName: z.string().trim().min(1, 'Medicine name is required').max(150),
  dosage: z.string().trim().min(1, 'Dosage is required').max(80),
  frequency: z.string().trim().min(1, 'Frequency is required').max(80),
  duration: z.string().trim().min(1, 'Duration is required').max(80),
  instructions: z.string().trim().max(250).optional().default(''),
});

const vitalsSchema = z.object({
  bp: z.string().trim().max(30).optional(),
  temperature: z.string().trim().max(20).optional(),
  pulse: z.coerce.number().min(20).max(300).optional(),
  spo2: z.coerce.number().min(50).max(100).optional(),
  weight: z.coerce.number().min(0.5).max(500).optional(),
});

export const createConsultationSchema = z.object({
  appointmentId: objectIdSchema,
  symptoms: z.string().trim().min(2, 'Symptoms are required').max(2000),
  diagnosis: z.string().trim().min(2, 'Diagnosis is required').max(2000),
  clinicalNotes: z.string().trim().max(4000).optional().default(''),
  advice: z.string().trim().max(2000).optional().default(''),
  vitals: vitalsSchema.optional(),
  prescriptionItems: z.array(prescriptionItemSchema).optional().default([]),
  labTestsRequested: z.array(z.string().trim().min(1).max(150)).optional().default([]),
  markCompleted: z.boolean().optional().default(true),
});

export const updateConsultationSchema = createConsultationSchema
  .omit({ appointmentId: true })
  .partial();
