import { generateDocumentCode } from '../models/Counter.model';
import { Doctor } from '../models/Doctor.model';
import { HospitalSettings } from '../models/HospitalSettings.model';
import { LabRequest, LabRequestStatus } from '../models/LabRequest.model';
import { Patient } from '../models/Patient.model';
import { AppError } from '../utils/AppError';
import { parsePagination } from '../utils/currency';

export async function listLabRequests(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (query.status && typeof query.status === 'string') {
    filter.status = query.status;
  }
  if (query.priority && typeof query.priority === 'string') {
    filter.priority = query.priority;
  }
  if (query.patientId && typeof query.patientId === 'string') {
    filter.patientId = query.patientId;
  }
  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { requestNumber: { $regex: escaped, $options: 'i' } },
      { testName: { $regex: escaped, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    LabRequest.find(filter)
      .populate('patientId', 'uhid fullName age gender phone')
      .populate('doctorId', 'name department')
      .populate('updatedBy', 'name role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    LabRequest.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createLabRequest(input: {
  patientId: string;
  doctorId: string;
  consultationId?: string | null;
  admissionId?: string | null;
  testName: string;
  category?: string;
  priority?: 'Routine' | 'Urgent';
}) {
  const [patient, doctor] = await Promise.all([
    Patient.findById(input.patientId),
    Doctor.findById(input.doctorId),
  ]);
  if (!patient) throw new AppError('Patient not found.', 404);
  if (!doctor) throw new AppError('Doctor not found.', 404);

  const requestNumber = await generateDocumentCode('LAB', 'lab_req', 6);
  const labReq = await LabRequest.create({
    requestNumber,
    ...input,
  });

  return LabRequest.findById(labReq._id)
    .populate('patientId', 'uhid fullName age gender phone')
    .populate('doctorId', 'name department');
}

export async function updateLabRequest(
  id: string,
  input: { status: LabRequestStatus; resultSummary?: string },
  updatedBy: string
) {
  const labReq = await LabRequest.findByIdAndUpdate(
    id,
    {
      status: input.status,
      ...(input.resultSummary !== undefined ? { resultSummary: input.resultSummary } : {}),
      updatedBy,
    },
    { new: true, runValidators: true }
  )
    .populate('patientId', 'uhid fullName age gender phone')
    .populate('doctorId', 'name department')
    .populate('updatedBy', 'name role');

  if (!labReq) {
    throw new AppError('Lab request not found.', 404);
  }
  return labReq;
}

export async function getHospitalSettings() {
  let settings = await HospitalSettings.findOne({ key: 'DEFAULT' });
  if (!settings) {
    settings = await HospitalSettings.create({ key: 'DEFAULT' });
  }
  return settings;
}

export async function updateHospitalSettings(input: Record<string, unknown>) {
  const settings = await HospitalSettings.findOneAndUpdate(
    { key: 'DEFAULT' },
    { $set: input },
    { new: true, upsert: true, runValidators: true }
  );
  return settings;
}
