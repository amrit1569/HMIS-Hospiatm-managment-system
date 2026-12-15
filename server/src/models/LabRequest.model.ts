import mongoose, { Document, Schema } from 'mongoose';

export const LAB_REQUEST_STATUSES = [
  'Requested',
  'Sample Collected',
  'In Progress',
  'Completed',
  'Cancelled',
] as const;

export type LabRequestStatus = (typeof LAB_REQUEST_STATUSES)[number];

export interface ILabRequest extends Document {
  requestNumber: string;
  patientId: mongoose.Types.ObjectId;
  doctorId: mongoose.Types.ObjectId;
  consultationId?: mongoose.Types.ObjectId | null;
  admissionId?: mongoose.Types.ObjectId | null;
  testName: string;
  category: string;
  priority: 'Routine' | 'Urgent';
  status: LabRequestStatus;
  resultSummary?: string;
  updatedBy?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const labRequestSchema = new Schema<ILabRequest>(
  {
    requestNumber: { type: String, required: true, unique: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    consultationId: { type: Schema.Types.ObjectId, ref: 'Consultation', default: null },
    admissionId: { type: Schema.Types.ObjectId, ref: 'Admission', default: null },
    testName: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, trim: true, default: 'Pathology' },
    priority: { type: String, enum: ['Routine', 'Urgent'], default: 'Routine' },
    status: { type: String, enum: LAB_REQUEST_STATUSES, default: 'Requested' },
    resultSummary: { type: String, trim: true, default: '', maxlength: 2000 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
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

labRequestSchema.index({ status: 1, createdAt: -1 });
labRequestSchema.index({ patientId: 1 });

export const LabRequest = mongoose.model<ILabRequest>('LabRequest', labRequestSchema);
