import mongoose, { Document, Schema } from 'mongoose';

export const PAYMENT_MODES = ['Cash', 'UPI', 'Card', 'Bank Transfer'] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export interface IPayment extends Document {
  billId: mongoose.Types.ObjectId;
  patientId: mongoose.Types.ObjectId;
  amount: number; // integer paise
  mode: PaymentMode;
  paidAt: Date;
  reference: string;
  idempotencyKey?: string | null;
  notes?: string;
  receivedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    billId: { type: Schema.Types.ObjectId, ref: 'Bill', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    amount: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Payment amount must be a positive integer in paise',
      },
    },
    mode: { type: String, enum: PAYMENT_MODES, required: true },
    paidAt: { type: Date, required: true, default: Date.now },
    reference: { type: String, required: true, unique: true, trim: true, uppercase: true },
    idempotencyKey: { type: String, trim: true, default: null },
    notes: { type: String, trim: true, default: '' },
    receivedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete (ret as Record<string, unknown>).__v;
        return ret;
      },
    },
  }
);

paymentSchema.index({ billId: 1, paidAt: -1 });
paymentSchema.index({ patientId: 1, paidAt: -1 });
paymentSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
