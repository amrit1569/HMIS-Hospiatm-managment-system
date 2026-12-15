import mongoose, { Document, Schema } from 'mongoose';

export const BILL_ITEM_CATEGORIES = [
  'Consultation',
  'Room/Bed',
  'Procedure',
  'Lab',
  'Pharmacy',
  'Other',
] as const;

export const PAYMENT_STATUSES = ['Unpaid', 'Partially Paid', 'Paid'] as const;

export type BillItemCategory = (typeof BILL_ITEM_CATEGORIES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface IBillItem {
  _id?: mongoose.Types.ObjectId;
  description: string;
  category: BillItemCategory;
  quantity: number;
  unitPrice: number; // integer paise
  total: number; // integer paise = quantity * unitPrice
  addedBy?: mongoose.Types.ObjectId;
  addedAt: Date;
}

export interface IBill extends Document {
  patientId: mongoose.Types.ObjectId;
  admissionId: mongoose.Types.ObjectId;
  billNumber: string;
  items: IBillItem[];
  subtotal: number; // integer paise
  discount: number; // integer paise
  tax: number; // integer paise
  grandTotal: number; // integer paise
  totalPaid: number; // integer paise
  outstandingBalance: number; // integer paise
  paymentStatus: PaymentStatus;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const intValidator = {
  validator: Number.isInteger,
  message: 'Monetary value must be an integer in paise',
};

const billItemSchema = new Schema<IBillItem>(
  {
    description: { type: String, required: true, trim: true, maxlength: 250 },
    category: { type: String, enum: BILL_ITEM_CATEGORIES, required: true },
    quantity: { type: Number, required: true, min: 1, validate: intValidator },
    unitPrice: { type: Number, required: true, min: 0, validate: intValidator },
    total: { type: Number, required: true, min: 0, validate: intValidator },
    addedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const billSchema = new Schema<IBill>(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    admissionId: { type: Schema.Types.ObjectId, ref: 'Admission', required: true, unique: true },
    billNumber: { type: String, required: true, unique: true, trim: true },
    items: { type: [billItemSchema], default: [] },
    subtotal: { type: Number, required: true, min: 0, default: 0, validate: intValidator },
    discount: { type: Number, required: true, min: 0, default: 0, validate: intValidator },
    tax: { type: Number, required: true, min: 0, default: 0, validate: intValidator },
    grandTotal: { type: Number, required: true, min: 0, default: 0, validate: intValidator },
    totalPaid: { type: Number, required: true, min: 0, default: 0, validate: intValidator },
    outstandingBalance: { type: Number, required: true, min: 0, default: 0, validate: intValidator },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'Unpaid' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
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

billSchema.index({ patientId: 1, createdAt: -1 });
billSchema.index({ paymentStatus: 1, outstandingBalance: -1 });

export const Bill = mongoose.model<IBill>('Bill', billSchema);
