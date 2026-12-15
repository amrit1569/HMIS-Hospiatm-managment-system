import { z } from 'zod';
import { APPOINTMENT_STATUSES } from '../models/Appointment.model';
import { objectIdSchema } from './auth.validator';

export const createAppointmentSchema = z.object({
  patientId: objectIdSchema,
  doctorId: objectIdSchema,
  department: z.string().trim().min(2, 'Department is required').max(80),
  appointmentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'appointmentDate must be YYYY-MM-DD'),
  timeSlot: z.string().trim().regex(/^\d{2}:\d{2}$/, 'timeSlot must be HH:mm (e.g. 10:30)'),
  reason: z.string().trim().min(2, 'Reason for visit is required').max(500),
});

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(APPOINTMENT_STATUSES),
  cancellationReason: z.string().trim().max(300).optional(),
});

export const cancelAppointmentSchema = z.object({
  cancellationReason: z.string().trim().max(300).optional().default('Cancelled by staff'),
});
