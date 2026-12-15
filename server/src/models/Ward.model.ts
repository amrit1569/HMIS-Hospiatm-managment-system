import mongoose, { Document, Schema } from 'mongoose';

export const WARD_TYPES = [
  'General',
  'Semi-Private',
  'Private',
  'ICU',
  'Emergency',
  'Pediatric',
  'Maternity',
] as const;

export type WardType = (typeof WARD_TYPES)[number];

export interface IWard extends Document {
  name: string;
  type: WardType;
  floor: string;
  dailyRate: number; // integer paise
  description: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const wardSchema = new Schema<IWard>(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    type: { type: String, enum: WARD_TYPES, required: true },
    floor: { type: String, required: true, trim: true, maxlength: 50 },
    dailyRate: {
      type: Number,
      required: true,
      min: 0,
      default: 150000,
      validate: {
        validator: Number.isInteger,
        message: 'dailyRate must be an integer in paise',
      },
    },
    description: { type: String, trim: true, default: '', maxlength: 500 },
    active: { type: Boolean, default: true },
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

export const Ward = mongoose.model<IWard>('Ward', wardSchema);
