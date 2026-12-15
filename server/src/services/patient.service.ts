import { Admission } from '../models/Admission.model';
import { Appointment } from '../models/Appointment.model';
import { Bill } from '../models/Bill.model';
import { Consultation } from '../models/Consultation.model';
import { generateDocumentCode } from '../models/Counter.model';
import { Discharge } from '../models/Discharge.model';
import { LabRequest } from '../models/LabRequest.model';
import { Patient } from '../models/Patient.model';
import { Payment } from '../models/Payment.model';
import { AppError } from '../utils/AppError';
import { parsePagination } from '../utils/currency';

function computeAgeFromDOB(dob: Date): number {
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

export async function listPatients(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { uhid: { $regex: escaped, $options: 'i' } },
      { fullName: { $regex: escaped, $options: 'i' } },
      { phone: { $regex: escaped, $options: 'i' } },
    ];
  }
  if (query.gender && typeof query.gender === 'string') {
    filter.gender = query.gender;
  }

  const sortField = query.sortBy === 'fullName' ? 'fullName' : 'createdAt';
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    Patient.find(filter)
      .sort({ [sortField]: sortOrder })
      .skip(skip)
      .limit(limit),
    Patient.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createPatient(
  input: {
    fullName: string;
    dateOfBirth?: Date | null;
    age?: number;
    gender: 'Male' | 'Female' | 'Other';
    phone: string;
    email?: string;
    bloodGroup?: string;
    address: string;
    emergencyContact: { name: string; relation: string; phone: string };
    allergies?: string;
  },
  createdBy: string
) {
  const computedAge =
    input.age !== undefined
      ? input.age
      : input.dateOfBirth
        ? computeAgeFromDOB(input.dateOfBirth)
        : 0;

  const uhid = await generateDocumentCode('HIMS', 'patient_uhid', 6);

  const patient = await Patient.create({
    uhid,
    fullName: input.fullName,
    dateOfBirth: input.dateOfBirth ?? null,
    age: computedAge,
    gender: input.gender,
    phone: input.phone,
    email: input.email ?? '',
    bloodGroup: input.bloodGroup ?? 'Unknown',
    address: input.address,
    emergencyContact: input.emergencyContact,
    allergies: input.allergies ?? '',
    createdBy,
  });

  return patient;
}

export async function getPatientById(id: string) {
  const patient = await Patient.findById(id);
  if (!patient) {
    throw new AppError('Patient not found.', 404);
  }
  return patient;
}

export async function updatePatient(id: string, input: Record<string, unknown>) {
  const updatePayload = { ...input };
  if (updatePayload.dateOfBirth instanceof Date && updatePayload.age === undefined) {
    updatePayload.age = computeAgeFromDOB(updatePayload.dateOfBirth);
  }

  const patient = await Patient.findByIdAndUpdate(id, updatePayload, {
    new: true,
    runValidators: true,
  });

  if (!patient) {
    throw new AppError('Patient not found.', 404);
  }
  return patient;
}

export async function getPatientHistory(id: string) {
  const patient = await getPatientById(id);

  const [appointments, consultations, admissions, bills, payments, discharges, labRequests] =
    await Promise.all([
      Appointment.find({ patientId: id })
        .populate('doctorId', 'name department speciality')
        .sort({ appointmentDate: -1, timeSlot: -1 }),
      Consultation.find({ patientId: id })
        .populate('doctorId', 'name department speciality')
        .populate('appointmentId', 'appointmentNumber appointmentDateKey timeSlot')
        .sort({ createdAt: -1 }),
      Admission.find({ patientId: id })
        .populate('doctorId', 'name department speciality')
        .populate({
          path: 'bedId',
          select: 'bedNumber type status wardId',
          populate: { path: 'wardId', select: 'name type floor' },
        })
        .sort({ admissionAt: -1 }),
      Bill.find({ patientId: id })
        .populate('admissionId', 'admissionNumber admissionAt status')
        .sort({ createdAt: -1 }),
      Payment.find({ patientId: id })
        .populate('billId', 'billNumber')
        .populate('receivedBy', 'name role')
        .sort({ paidAt: -1 }),
      Discharge.find({ patientId: id })
        .populate('admissionId', 'admissionNumber admissionAt')
        .populate('approvedBy', 'name role')
        .sort({ dischargeAt: -1 }),
      LabRequest.find({ patientId: id })
        .populate('doctorId', 'name department')
        .sort({ createdAt: -1 }),
    ]);

  return {
    patient,
    appointments,
    consultations,
    admissions,
    bills,
    payments,
    discharges,
    labRequests,
  };
}
