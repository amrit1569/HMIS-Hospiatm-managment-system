import { runWithOptionalTransaction } from '../config/database';
import { Admission } from '../models/Admission.model';
import { Bed } from '../models/Bed.model';
import { Bill } from '../models/Bill.model';
import { generateDocumentCode } from '../models/Counter.model';
import { Discharge } from '../models/Discharge.model';
import { Doctor } from '../models/Doctor.model';
import { Patient } from '../models/Patient.model';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import { parsePagination } from '../utils/currency';

export async function listAdmissions(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (query.status && typeof query.status === 'string') {
    filter.status = query.status;
  }
  if (query.department && typeof query.department === 'string') {
    filter.department = query.department;
  }
  if (query.doctorId && typeof query.doctorId === 'string') {
    filter.doctorId = query.doctorId;
  }
  if (query.patientId && typeof query.patientId === 'string') {
    filter.patientId = query.patientId;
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
      { admissionNumber: { $regex: escaped, $options: 'i' } },
      { admissionReason: { $regex: escaped, $options: 'i' } },
      ...(patientIds.length > 0 ? [{ patientId: { $in: patientIds } }] : []),
    ];
  }

  const [items, total] = await Promise.all([
    Admission.find(filter)
      .populate('patientId', 'uhid fullName age gender phone')
      .populate('doctorId', 'name department speciality')
      .populate({
        path: 'bedId',
        select: 'bedNumber type status dailyRate wardId',
        populate: { path: 'wardId', select: 'name type floor' },
      })
      .sort({ admissionAt: -1 })
      .skip(skip)
      .limit(limit),
    Admission.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createAdmission(
  input: {
    patientId: string;
    doctorId: string;
    department: string;
    bedId: string;
    admissionAt?: Date;
    admissionReason: string;
  },
  createdBy: string
) {
  const [patient, doctor, activeAdmission] = await Promise.all([
    Patient.findById(input.patientId),
    Doctor.findById(input.doctorId),
    Admission.findOne({ patientId: input.patientId, status: 'Admitted' }),
  ]);

  if (!patient) {
    throw new AppError('Patient not found.', 404, [
      { field: 'patientId', message: 'Patient not found' },
    ]);
  }
  if (!doctor) {
    throw new AppError('Attending doctor not found.', 404, [
      { field: 'doctorId', message: 'Doctor not found' },
    ]);
  }
  if (!doctor.active) {
    throw new AppError('Selected doctor is currently inactive.', 400);
  }
  if (activeAdmission) {
    throw new AppError(
      `Patient ${patient.fullName} (${patient.uhid}) already has an active admission (${activeAdmission.admissionNumber}).`,
      409,
      [{ field: 'patientId', message: 'Patient already admitted' }]
    );
  }

  const admission = await runWithOptionalTransaction(async (session) => {
    // Atomically claim the bed ONLY if Available to prevent double allocation race conditions
    const claimedBed = await Bed.findOneAndUpdate(
      { _id: input.bedId, status: 'Available' },
      {
        $set: {
          status: 'Occupied',
          currentPatientId: patient._id,
        },
      },
      { new: true, session: session ?? undefined }
    );

    if (!claimedBed) {
      const targetBed = await Bed.findById(input.bedId).session(session);
      if (!targetBed) {
        throw new AppError('Selected bed does not exist.', 404, [
          { field: 'bedId', message: 'Bed not found' },
        ]);
      }
      throw new AppError(
        `Bed ${targetBed.bedNumber} is currently ${targetBed.status} and cannot be allocated to another patient.`,
        409,
        [{ field: 'bedId', message: `Bed is ${targetBed.status}` }]
      );
    }

    const admissionNumber = await generateDocumentCode('ADM', 'admission_num', 6, session);

    try {
      const [created] = await Admission.create(
        [
          {
            admissionNumber,
            patientId: patient._id,
            doctorId: doctor._id,
            department: input.department || doctor.department,
            bedId: claimedBed._id,
            admissionAt: input.admissionAt ?? new Date(),
            admissionReason: input.admissionReason,
            status: 'Admitted',
            createdBy,
          },
        ],
        { session: session ?? undefined }
      );

      await Bed.updateOne(
        { _id: claimedBed._id },
        { $set: { currentAdmissionId: created._id } },
        { session: session ?? undefined }
      );

      return created;
    } catch (err) {
      // Compensating rollback for standalone MongoDB when transaction is absent
      if (!session) {
        await Bed.findOneAndUpdate(
          { _id: claimedBed._id, currentPatientId: patient._id },
          {
            $set: {
              status: 'Available',
              currentPatientId: null,
              currentAdmissionId: null,
            },
          }
        );
      }
      throw err;
    }
  });

  return Admission.findById(admission._id)
    .populate('patientId', 'uhid fullName age gender phone')
    .populate('doctorId', 'name department speciality')
    .populate({
      path: 'bedId',
      select: 'bedNumber type status dailyRate wardId',
      populate: { path: 'wardId', select: 'name type floor' },
    });
}

export async function getAdmissionById(id: string) {
  const admission = await Admission.findById(id)
    .populate('patientId')
    .populate('doctorId')
    .populate({
      path: 'bedId',
      populate: { path: 'wardId' },
    })
    .populate('createdBy', 'name role');

  if (!admission) {
    throw new AppError('Admission not found.', 404);
  }

  const [bill, discharge] = await Promise.all([
    Bill.findOne({ admissionId: id }),
    Discharge.findOne({ admissionId: id }).populate('approvedBy', 'name role'),
  ]);

  return { admission, bill, discharge };
}

export async function addNursingNote(
  admissionId: string,
  input: { note: string; vitalsSummary?: string },
  currentUser: AuthenticatedUser
) {
  const admission = await Admission.findById(admissionId);
  if (!admission) {
    throw new AppError('Admission not found.', 404);
  }
  if (admission.status !== 'Admitted') {
    throw new AppError('Cannot add nursing notes to a discharged admission.', 400);
  }

  admission.nursingNotes.push({
    note: input.note,
    vitalsSummary: input.vitalsSummary ?? '',
    recordedBy: currentUser.id as unknown as typeof admission.createdBy,
    recordedByName: currentUser.name,
    recordedAt: new Date(),
  });

  await admission.save();
  return getAdmissionById(admissionId);
}
