import mongoose, { Document, Schema } from 'mongoose';

export const DISCHARGE_FINAL_STATUSES = [
  'Completed',
  'Completed with Admin Override',
  'Against Medical Advice',
] as const;

export type DischargeFinalStatus = (typeof DISCHARGE_FINAL_STATUSES)[number];

export interface IDischarge extends Document {
  admissionId: mongoose.Types.ObjectId;
  patientId: mongoose.Types.ObjectId;
  billId: mongoose.Types.ObjectId;
  dischargeAt: Date;
  diagnosis: string;
  summary: string;
  advice: string;
  followUp: string;
  finalStatus: DischargeFinalStatus;
  overrideUsed: boolean;
  overrideReason?: string;
  approvedBy?: mongoose.Types.ObjectId | null;
  outstandingAtDischarge: number; // integer paise
  dischargedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const dischargeSchema = new Schema<IDischarge>(
  {
    admissionId: { type: Schema.Types.ObjectId, ref: 'Admission', required: true, unique: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    billId: { type: Schema.Types.ObjectId, ref: 'Bill', required: true },
    dischargeAt: { type: Date, required: true, default: Date.now },
    diagnosis: { type: String, required: true, trim: true, maxlength: 2000 },
    summary: { type: String, required: true, trim: true, maxlength: 4000 },
    advice: { type: String, required: true, trim: true, maxlength: 2000 },
    followUp: { type: String, required: true, trim: true, maxlength: 1000 },
    finalStatus: {
      type: String,
      enum: DISCHARGE_FINAL_STATUSES,
      default: 'Completed',
    },
    overrideUsed: { type: Boolean, default: false },
    overrideReason: { type: String, trim: true, default: '' },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    outstandingAtDischarge: { type: Number, required: true, default: 0, min: 0 },
    dischargedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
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

dischargeSchema.index({ patientId: 1, dischargeAt: -1 });
dischargeSchema.index({ dischargeAt: -1 });

export const Discharge = mongoose.model<IDischarge>('Discharge', dischargeSchema);
