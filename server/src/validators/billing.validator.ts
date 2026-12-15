import { z } from 'zod';
import { BILL_ITEM_CATEGORIES } from '../models/Bill.model';
import { PAYMENT_MODES } from '../models/Payment.model';
import { objectIdSchema } from './auth.validator';

export const billItemInputSchema = z.object({
  description: z.string().trim().min(2, 'Description is required').max(250),
  category: z.enum(BILL_ITEM_CATEGORIES),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(10000),
  unitPrice: z.coerce
    .number()
    .int('Unit price must be integer paise')
    .min(0, 'Unit price cannot be negative'),
});

export const createBillSchema = z.object({
  admissionId: objectIdSchema,
  items: z.array(billItemInputSchema).optional().default([]),
  discount: z.coerce.number().int().min(0).optional().default(0),
  tax: z.coerce.number().int().min(0).optional().default(0),
  taxPercent: z.coerce.number().min(0).max(28).optional(),
});

export const addBillItemSchema = billItemInputSchema;

export const updateBillItemSchema = z.object({
  description: z.string().trim().min(2).max(250).optional(),
  category: z.enum(BILL_ITEM_CATEGORIES).optional(),
  quantity: z.coerce.number().int().min(1).max(10000).optional(),
  unitPrice: z.coerce.number().int().min(0).optional(),
});

export const updateBillFinancialsSchema = z.object({
  discount: z.coerce.number().int().min(0).optional(),
  tax: z.coerce.number().int().min(0).optional(),
  taxPercent: z.coerce.number().min(0).max(28).optional(),
});

export const createPaymentSchema = z.object({
  billId: objectIdSchema,
  amount: z.coerce
    .number()
    .int('Payment amount must be an integer in paise')
    .positive('Payment amount must be greater than zero'),
  mode: z.enum(PAYMENT_MODES),
  paidAt: z.coerce.date().optional(),
  reference: z.string().trim().min(3).max(80).optional(),
  idempotencyKey: z.string().trim().min(6).max(120).optional(),
  notes: z.string().trim().max(300).optional().default(''),
});
