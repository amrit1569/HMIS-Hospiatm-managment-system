import { AuthenticatedUser } from '../types/express';
import {
  ACTIVE_APPOINTMENT_STATUSES,
  Appointment,
  AppointmentStatus,
} from '../models/Appointment.model';
import { Consultation } from '../models/Consultation.model';
import { generateDocumentCode } from '../models/Counter.model';
import { Doctor } from '../models/Doctor.model';
import { Patient } from '../models/Patient.model';
import { AppError } from '../utils/AppError';
import { parsePagination } from '../utils/currency';

export async function listAppointments(
  query: Record<string, unknown>,
  currentUser: AuthenticatedUser
) {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  // Doctors can view only their own assigned appointments (fail closed if unlinked)
  if (currentUser.role === 'DOCTOR') {
    if (!currentUser.doctorId) {
      return { items: [], meta: { page, limit, total: 0, totalPages: 1 } };
    }
    filter.doctorId = currentUser.doctorId;
  } else if (query.doctorId && typeof query.doctorId === 'string') {
    filter.doctorId = query.doctorId;
  }

  if (query.patientId && typeof query.patientId === 'string') {
    filter.patientId = query.patientId;
  }
  if (query.status && typeof query.status === 'string') {
    filter.status = query.status;
  }
  if (query.date && typeof query.date === 'string') {
    filter.appointmentDateKey = query.date;
  }
  if (query.department && typeof query.department === 'string') {
    filter.department = query.department;
  }

  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matchingPatients = await Patient.find({
      $or: [
        { fullName: { $regex: escaped, $options: 'i' } },
        { uhid: { $regex: escaped, $options: 'i' } },
        { phone: { $regex: escaped, $options: 'i' } },
      ],
    })
      .select('_id')
      .lean();
    const patientIds = matchingPatients.map((p) => p._id);
    filter.$or = [
      { appointmentNumber: { $regex: escaped, $options: 'i' } },
      { reason: { $regex: escaped, $options: 'i' } },
      ...(patientIds.length > 0 ? [{ patientId: { $in: patientIds } }] : []),
    ];
  }

  const [items, total] = await Promise.all([
    Appointment.find(filter)
      .populate('patientId', 'uhid fullName age gender phone')
      .populate('doctorId', 'name department speciality consultationFee')
      .populate('createdBy', 'name role')
      .sort({ appointmentDate: -1, timeSlot: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Appointment.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createAppointment(
  input: {
    patientId: string;
    doctorId: string;
    department: string;
    appointmentDate: string;
    timeSlot: string;
    reason: string;
  },
  createdBy: string
) {
  const [patient, doctor] = await Promise.all([
    Patient.findById(input.patientId),
    Doctor.findById(input.doctorId),
  ]);

  if (!patient) {
    throw new AppError('Selected patient does not exist.', 404, [
      { field: 'patientId', message: 'Patient not found' },
    ]);
  }
  if (!doctor) {
    throw new AppError('Selected doctor does not exist.', 404, [
      { field: 'doctorId', message: 'Doctor not found' },
    ]);
  }
  if (!doctor.active) {
    throw new AppError('Selected doctor is currently inactive.', 400, [
      { field: 'doctorId', message: 'Doctor is inactive' },
    ]);
  }

  // Prevent duplicate active bookings for the same doctor, date, and time slot
  const conflicting = await Appointment.findOne({
    doctorId: input.doctorId,
    appointmentDateKey: input.appointmentDate,
    timeSlot: input.timeSlot,
    status: { $in: ACTIVE_APPOINTMENT_STATUSES },
  });

  if (conflicting) {
    throw new AppError(
      `Dr. ${doctor.name} already has an active appointment on ${input.appointmentDate} at ${input.timeSlot}.`,
      409,
      [
        {
          field: 'timeSlot',
          message: 'Time slot is already booked for this doctor',
        },
      ]
    );
  }

  const appointmentNumber = await generateDocumentCode('APT', 'appointment_num', 6);
  const normalizedDate = new Date(`${input.appointmentDate}T00:00:00.000Z`);

  const appointment = await Appointment.create({
    appointmentNumber,
    patientId: input.patientId,
    doctorId: input.doctorId,
    department: input.department || doctor.department,
    appointmentDate: normalizedDate,
    appointmentDateKey: input.appointmentDate,
    timeSlot: input.timeSlot,
    reason: input.reason,
    status: 'Booked',
    isActiveSlot: true,
    createdBy,
  });

  return Appointment.findById(appointment._id)
    .populate('patientId', 'uhid fullName age gender phone')
    .populate('doctorId', 'name department speciality consultationFee');
}

export async function getAppointmentById(id: string, currentUser: AuthenticatedUser) {
  const appointment = await Appointment.findById(id)
    .populate('patientId')
    .populate('doctorId')
    .populate('createdBy', 'name role');

  if (!appointment) {
    throw new AppError('Appointment not found.', 404);
  }

  if (
    currentUser.role === 'DOCTOR' &&
    (!currentUser.doctorId ||
      String((appointment.doctorId as unknown as { _id: string })._id) !== currentUser.doctorId)
  ) {
    throw new AppError('Access denied. This appointment is assigned to another doctor.', 403);
  }

  const consultation = await Consultation.findOne({ appointmentId: id });
  return { appointment, consultation };
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus,
  currentUser: AuthenticatedUser,
  cancellationReason?: string
) {
  const appointment = await Appointment.findById(id);
  if (!appointment) {
    throw new AppError('Appointment not found.', 404);
  }

  if (
    currentUser.role === 'DOCTOR' &&
    (!currentUser.doctorId || String(appointment.doctorId) !== currentUser.doctorId)
  ) {
    throw new AppError('Access denied. You can only update your own assigned appointments.', 403);
  }

  if (appointment.status === 'Cancelled' && status !== 'Cancelled') {
    throw new AppError('Cancelled appointments cannot be reopened. Book a new appointment.', 400);
  }
  if (appointment.status === 'Completed' && status !== 'Completed') {
    throw new AppError('Completed appointments cannot be reverted or cancelled.', 400);
  }

  appointment.status = status;
  appointment.isActiveSlot = ACTIVE_APPOINTMENT_STATUSES.includes(status);
  if (status === 'Cancelled' && cancellationReason) {
    appointment.cancellationReason = cancellationReason;
  }

  await appointment.save();
  return Appointment.findById(id)
    .populate('patientId', 'uhid fullName age gender phone')
    .populate('doctorId', 'name department speciality consultationFee');
}
