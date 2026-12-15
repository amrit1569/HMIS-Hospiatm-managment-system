import mongoose, { Document, Schema } from 'mongoose';

export const APPOINTMENT_STATUSES = [
  'Booked',
  'Confirmed',
  'Checked-in',
  'Completed',
  'Cancelled',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const ACTIVE_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'Booked',
  'Confirmed',
  'Checked-in',
];

export interface IAppointment extends Document {
  appointmentNumber: string;
  patientId: mongoose.Types.ObjectId;
  doctorId: mongoose.Types.ObjectId;
  department: string;
  appointmentDate: Date;
  appointmentDateKey: string; // YYYY-MM-DD
  timeSlot: string; // HH:mm
  reason: string;
  status: AppointmentStatus;
  isActiveSlot: boolean;
  cancellationReason?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const appointmentSchema = new Schema<IAppointment>(
  {
    appointmentNumber: { type: String, required: true, unique: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    department: { type: String, required: true, trim: true },
    appointmentDate: { type: Date, required: true },
    appointmentDateKey: { type: String, required: true, trim: true },
    timeSlot: { type: String, required: true, trim: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      default: 'Booked',
    },
    isActiveSlot: {
      type: Boolean,
      default: true,
    },
    cancellationReason: { type: String, trim: true, default: '' },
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

appointmentSchema.pre('validate', function (next) {
  this.isActiveSlot = ACTIVE_APPOINTMENT_STATUSES.includes(this.status);
  next();
});

// Prevent duplicate active bookings for the same doctor, date, and time slot
appointmentSchema.index(
  { doctorId: 1, appointmentDateKey: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: { isActiveSlot: true },
  }
);
appointmentSchema.index({ patientId: 1, appointmentDate: -1 });
appointmentSchema.index({ appointmentDateKey: 1, status: 1 });

export const Appointment = mongoose.model<IAppointment>('Appointment', appointmentSchema);
