import mongoose, { Document, Schema } from 'mongoose';

export interface IPrescriptionItem {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export interface IVitals {
  bp?: string;
  temperature?: string;
  pulse?: number;
  spo2?: number;
  weight?: number;
}

export interface IConsultation extends Document {
  appointmentId: mongoose.Types.ObjectId;
  patientId: mongoose.Types.ObjectId;
  doctorId: mongoose.Types.ObjectId;
  symptoms: string;
  diagnosis: string;
  clinicalNotes: string;
  advice: string;
  vitals?: IVitals;
  prescriptionItems: IPrescriptionItem[];
  labTestsRequested: string[];
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const prescriptionItemSchema = new Schema<IPrescriptionItem>(
  {
    medicineName: { type: String, required: true, trim: true },
    dosage: { type: String, required: true, trim: true },
    frequency: { type: String, required: true, trim: true },
    duration: { type: String, required: true, trim: true },
    instructions: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const vitalsSchema = new Schema<IVitals>(
  {
    bp: { type: String, trim: true },
    temperature: { type: String, trim: true },
    pulse: { type: Number, min: 20, max: 300 },
    spo2: { type: Number, min: 50, max: 100 },
    weight: { type: Number, min: 0.5, max: 500 },
  },
  { _id: false }
);

const consultationSchema = new Schema<IConsultation>(
  {
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', required: true, unique: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    symptoms: { type: String, required: true, trim: true, maxlength: 2000 },
    diagnosis: { type: String, required: true, trim: true, maxlength: 2000 },
    clinicalNotes: { type: String, trim: true, default: '', maxlength: 4000 },
    advice: { type: String, trim: true, default: '', maxlength: 2000 },
    vitals: { type: vitalsSchema, default: undefined },
    prescriptionItems: { type: [prescriptionItemSchema], default: [] },
    labTestsRequested: { type: [String], default: [] },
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

consultationSchema.index({ patientId: 1, createdAt: -1 });
consultationSchema.index({ doctorId: 1, createdAt: -1 });

export const Consultation = mongoose.model<IConsultation>('Consultation', consultationSchema);
