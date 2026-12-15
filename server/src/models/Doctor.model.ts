import mongoose, { Document, Schema } from 'mongoose';

export interface IDoctorAvailability {
  days: string[];
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
}

export interface IDoctor extends Document {
  name: string;
  email: string;
  phone: string;
  department: string;
  speciality: string;
  qualification: string;
  availability: IDoctorAvailability;
  consultationFee: number; // integer paise
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const availabilitySchema = new Schema<IDoctorAvailability>(
  {
    days: {
      type: [String],
      default: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    },
    startTime: { type: String, default: '09:00' },
    endTime: { type: String, default: '17:00' },
    slotDurationMinutes: { type: Number, default: 30, min: 10, max: 120 },
  },
  { _id: false }
);

const doctorSchema = new Schema<IDoctor>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true },
    speciality: { type: String, required: true, trim: true },
    qualification: { type: String, trim: true, default: 'MBBS, MD' },
    availability: { type: availabilitySchema, default: () => ({}) },
    consultationFee: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'consultationFee must be an integer in paise',
      },
    },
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

doctorSchema.index({ department: 1, active: 1 });
doctorSchema.index({ name: 1 });

export const Doctor = mongoose.model<IDoctor>('Doctor', doctorSchema);
