import mongoose, { Document, Schema } from 'mongoose';

export const BED_TYPES = [
  'Standard',
  'Semi-Private',
  'Private',
  'ICU',
  'Pediatric',
  'Isolation',
] as const;

export const BED_STATUSES = ['Available', 'Occupied', 'Cleaning', 'Maintenance'] as const;

export type BedType = (typeof BED_TYPES)[number];
export type BedStatus = (typeof BED_STATUSES)[number];

export interface IBed extends Document {
  wardId: mongoose.Types.ObjectId;
  bedNumber: string;
  type: BedType;
  status: BedStatus;
  dailyRate: number; // integer paise
  currentAdmissionId?: mongoose.Types.ObjectId | null;
  currentPatientId?: mongoose.Types.ObjectId | null;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const bedSchema = new Schema<IBed>(
  {
    wardId: { type: Schema.Types.ObjectId, ref: 'Ward', required: true },
    bedNumber: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
    type: { type: String, enum: BED_TYPES, required: true },
    status: { type: String, enum: BED_STATUSES, default: 'Available' },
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
    currentAdmissionId: { type: Schema.Types.ObjectId, ref: 'Admission', default: null },
    currentPatientId: { type: Schema.Types.ObjectId, ref: 'Patient', default: null },
    notes: { type: String, trim: true, default: '' },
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

// Prevent duplicate bed numbers within the same ward
bedSchema.index({ wardId: 1, bedNumber: 1 }, { unique: true });
bedSchema.index({ status: 1 });

export const Bed = mongoose.model<IBed>('Bed', bedSchema);
