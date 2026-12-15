import mongoose, { Document, Schema } from 'mongoose';

export const ADMISSION_STATUSES = ['Admitted', 'Discharged'] as const;
export type AdmissionStatus = (typeof ADMISSION_STATUSES)[number];

export interface INursingNote {
  _id?: mongoose.Types.ObjectId;
  note: string;
  vitalsSummary?: string;
  recordedBy: mongoose.Types.ObjectId;
  recordedByName: string;
  recordedAt: Date;
}

export interface IAdmission extends Document {
  admissionNumber: string;
  patientId: mongoose.Types.ObjectId;
  doctorId: mongoose.Types.ObjectId;
  department: string;
  bedId: mongoose.Types.ObjectId;
  admissionAt: Date;
  admissionReason: string;
  status: AdmissionStatus;
  nursingNotes: INursingNote[];
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const nursingNoteSchema = new Schema<INursingNote>(
  {
    note: { type: String, required: true, trim: true, maxlength: 2000 },
    vitalsSummary: { type: String, trim: true, default: '' },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    recordedByName: { type: String, required: true, trim: true },
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const admissionSchema = new Schema<IAdmission>(
  {
    admissionNumber: { type: String, required: true, unique: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    department: { type: String, required: true, trim: true },
    bedId: { type: Schema.Types.ObjectId, ref: 'Bed', required: true },
    admissionAt: { type: Date, required: true, default: Date.now },
    admissionReason: { type: String, required: true, trim: true, maxlength: 1000 },
    status: { type: String, enum: ADMISSION_STATUSES, default: 'Admitted' },
    nursingNotes: { type: [nursingNoteSchema], default: [] },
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

// Guarantee a patient cannot have multiple simultaneous active admissions
admissionSchema.index(
  { patientId: 1 },
  { unique: true, partialFilterExpression: { status: 'Admitted' } }
);
// Guarantee a bed cannot be bound to multiple simultaneous active admissions
admissionSchema.index(
  { bedId: 1 },
  { unique: true, partialFilterExpression: { status: 'Admitted' } }
);
admissionSchema.index({ status: 1, admissionAt: -1 });

export const Admission = mongoose.model<IAdmission>('Admission', admissionSchema);
