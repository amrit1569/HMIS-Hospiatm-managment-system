import mongoose, { Document, Schema } from 'mongoose';

export interface IHospitalSettings extends Document {
  key: string;
  hospitalName: string;
  hospitalCode: string;
  address: string;
  phone: string;
  email: string;
  defaultTaxPercent: number;
  currency: string;
  defaultConsultationFee: number; // integer paise
  updatedAt: Date;
}

const hospitalSettingsSchema = new Schema<IHospitalSettings>(
  {
    key: { type: String, required: true, unique: true, default: 'DEFAULT' },
    hospitalName: { type: String, required: true, default: 'MedCore Multispeciality Hospital' },
    hospitalCode: { type: String, required: true, default: 'HIMS' },
    address: { type: String, default: '100 Healthcare Avenue, Sector 14, Bengaluru 560001' },
    phone: { type: String, default: '+91-80-4000-1200' },
    email: { type: String, default: 'care@medcorehims.demo' },
    defaultTaxPercent: { type: Number, default: 0, min: 0, max: 28 },
    currency: { type: String, default: 'INR' },
    defaultConsultationFee: { type: Number, default: 60000, min: 0 },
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

export const HospitalSettings = mongoose.model<IHospitalSettings>(
  'HospitalSettings',
  hospitalSettingsSchema
);
