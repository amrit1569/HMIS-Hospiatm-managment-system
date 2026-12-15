import mongoose, { Document, Schema } from 'mongoose';

export const GENDERS = ['Male', 'Female', 'Other'] as const;
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'] as const;

export interface IEmergencyContact {
  name: string;
  relation: string;
  phone: string;
}

export interface IPatient extends Document {
  uhid: string;
  fullName: string;
  dateOfBirth?: Date | null;
  age: number;
  gender: (typeof GENDERS)[number];
  phone: string;
  email?: string;
  bloodGroup?: (typeof BLOOD_GROUPS)[number];
  address: string;
  emergencyContact: IEmergencyContact;
  allergies?: string;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const emergencyContactSchema = new Schema<IEmergencyContact>(
  {
    name: { type: String, required: true, trim: true },
    relation: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const patientSchema = new Schema<IPatient>(
  {
    uhid: { type: String, required: true, unique: true, trim: true, uppercase: true },
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    dateOfBirth: { type: Date, default: null },
    age: { type: Number, required: true, min: 0, max: 130 },
    gender: { type: String, enum: GENDERS, required: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, default: 'Unknown' },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    emergencyContact: { type: emergencyContactSchema, required: true },
    allergies: { type: String, trim: true, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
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

patientSchema.index({ phone: 1 });
patientSchema.index({ fullName: 1 });
patientSchema.index({ createdAt: -1 });

export const Patient = mongoose.model<IPatient>('Patient', patientSchema);
