import { z } from 'zod';

const availabilitySchema = z.object({
  days: z.array(z.string().trim().min(2)).min(1, 'Select at least one day'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
  slotDurationMinutes: z.coerce.number().int().min(10).max(120).default(30),
});

export const createDoctorSchema = z.object({
  name: z.string().trim().min(2, 'Doctor name is required').max(120),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(20),
  department: z.string().trim().min(2, 'Department is required').max(80),
  speciality: z.string().trim().min(2, 'Speciality is required').max(100),
  qualification: z.string().trim().max(120).optional().default('MBBS, MD'),
  availability: availabilitySchema.optional(),
  consultationFee: z.coerce
    .number()
    .int('Consultation fee must be integer paise')
    .min(0, 'Consultation fee cannot be negative'),
  active: z.boolean().optional().default(true),
});

export const updateDoctorSchema = createDoctorSchema.partial();
