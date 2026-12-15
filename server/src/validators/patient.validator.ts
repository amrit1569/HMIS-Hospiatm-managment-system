import { z } from 'zod';
import { BLOOD_GROUPS, GENDERS } from '../models/Patient.model';

const emergencyContactSchema = z.object({
  name: z.string().trim().min(2, 'Emergency contact name is required').max(100),
  relation: z.string().trim().min(2, 'Relation is required').max(50),
  phone: z
    .string()
    .trim()
    .min(7, 'Emergency contact phone must be at least 7 digits')
    .max(20),
});

export const createPatientSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    dateOfBirth: z.coerce.date().nullable().optional(),
    age: z.coerce.number().int().min(0).max(130).optional(),
    gender: z.enum(GENDERS),
    phone: z.string().trim().min(7, 'Valid phone number is required').max(20),
    email: z.string().trim().email('Invalid email address').optional().or(z.literal('')),
    bloodGroup: z.enum(BLOOD_GROUPS).optional().default('Unknown'),
    address: z.string().trim().min(3, 'Address is required').max(500),
    emergencyContact: emergencyContactSchema,
    allergies: z.string().trim().max(500).optional().default(''),
  })
  .refine((data) => data.dateOfBirth !== undefined || data.age !== undefined, {
    message: 'Either dateOfBirth or age is required',
    path: ['age'],
  });

export const updatePatientSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  dateOfBirth: z.coerce.date().nullable().optional(),
  age: z.coerce.number().int().min(0).max(130).optional(),
  gender: z.enum(GENDERS).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  email: z.string().trim().email('Invalid email address').optional().or(z.literal('')),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  address: z.string().trim().min(3).max(500).optional(),
  emergencyContact: emergencyContactSchema.optional(),
  allergies: z.string().trim().max(500).optional(),
});
