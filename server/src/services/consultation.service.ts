import { Appointment } from '../models/Appointment.model';
import { Consultation } from '../models/Consultation.model';
import { generateDocumentCode } from '../models/Counter.model';
import { LabRequest } from '../models/LabRequest.model';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import { parsePagination } from '../utils/currency';

export async function listConsultations(
  query: Record<string, unknown>,
  currentUser: AuthenticatedUser
) {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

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
  if (query.appointmentId && typeof query.appointmentId === 'string') {
    filter.appointmentId = query.appointmentId;
  }

  const [items, total] = await Promise.all([
    Consultation.find(filter)
      .populate('patientId', 'uhid fullName age gender phone')
      .populate('doctorId', 'name department speciality')
      .populate('appointmentId', 'appointmentNumber appointmentDateKey timeSlot status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Consultation.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createConsultation(
  input: {
    appointmentId: string;
    symptoms: string;
    diagnosis: string;
    clinicalNotes?: string;
    advice?: string;
    vitals?: Record<string, unknown>;
    prescriptionItems?: Array<{
      medicineName: string;
      dosage: string;
      frequency: string;
      duration: string;
      instructions?: string;
    }>;
    labTestsRequested?: string[];
    markCompleted?: boolean;
  },
  currentUser: AuthenticatedUser
) {
  const appointment = await Appointment.findById(input.appointmentId);
  if (!appointment) {
    throw new AppError('Appointment not found.', 404);
  }
  if (appointment.status === 'Cancelled') {
    throw new AppError('Cannot record consultation for a cancelled appointment.', 400);
  }

  if (
    currentUser.role === 'DOCTOR' &&
    (!currentUser.doctorId || String(appointment.doctorId) !== currentUser.doctorId)
  ) {
    throw new AppError('Access denied. This appointment is assigned to another doctor.', 403);
  }

  const existing = await Consultation.findOne({ appointmentId: input.appointmentId });
  if (existing) {
    throw new AppError(
      'A consultation already exists for this appointment. Update the existing consultation instead.',
      409
    );
  }

  const consultation = await Consultation.create({
    appointmentId: appointment._id,
    patientId: appointment.patientId,
    doctorId: appointment.doctorId,
    symptoms: input.symptoms,
    diagnosis: input.diagnosis,
    clinicalNotes: input.clinicalNotes ?? '',
    advice: input.advice ?? '',
    vitals: input.vitals,
    prescriptionItems: input.prescriptionItems ?? [],
    labTestsRequested: input.labTestsRequested ?? [],
    createdBy: currentUser.id,
  });

  if (input.markCompleted !== false) {
    appointment.status = 'Completed';
    appointment.isActiveSlot = false;
    await appointment.save();
  }

  if (input.labTestsRequested && input.labTestsRequested.length > 0) {
    for (const testName of input.labTestsRequested) {
      const requestNumber = await generateDocumentCode('LAB', 'lab_req', 6);
      await LabRequest.create({
        requestNumber,
        patientId: appointment.patientId,
        doctorId: appointment.doctorId,
        consultationId: consultation._id,
        testName,
        category: 'Pathology',
        priority: 'Routine',
        status: 'Requested',
      });
    }
  }

  return Consultation.findById(consultation._id)
    .populate('patientId', 'uhid fullName age gender phone')
    .populate('doctorId', 'name department speciality')
    .populate('appointmentId', 'appointmentNumber appointmentDateKey timeSlot status');
}

export async function getConsultationById(id: string, currentUser: AuthenticatedUser) {
  const consultation = await Consultation.findById(id)
    .populate('patientId')
    .populate('doctorId')
    .populate('appointmentId');

  if (!consultation) {
    throw new AppError('Consultation record not found.', 404);
  }

  if (
    currentUser.role === 'DOCTOR' &&
    (!currentUser.doctorId ||
      String((consultation.doctorId as unknown as { _id: string })._id) !== currentUser.doctorId)
  ) {
    throw new AppError('Access denied. Consultation belongs to another doctor.', 403);
  }

  return consultation;
}

export async function updateConsultation(
  id: string,
  input: Record<string, unknown>,
  currentUser: AuthenticatedUser
) {
  const consultation = await Consultation.findById(id);
  if (!consultation) {
    throw new AppError('Consultation record not found.', 404);
  }

  if (
    currentUser.role === 'DOCTOR' &&
    (!currentUser.doctorId || String(consultation.doctorId) !== currentUser.doctorId)
  ) {
    throw new AppError('Access denied. You can only edit your own consultations.', 403);
  }

  const { markCompleted, ...updateFields } = input;
  Object.assign(consultation, updateFields);
  await consultation.save();

  if (markCompleted === true) {
    await Appointment.findByIdAndUpdate(consultation.appointmentId, {
      status: 'Completed',
      isActiveSlot: false,
    });
  }

  return Consultation.findById(id)
    .populate('patientId', 'uhid fullName age gender phone')
    .populate('doctorId', 'name department speciality')
    .populate('appointmentId', 'appointmentNumber appointmentDateKey timeSlot status');
}
