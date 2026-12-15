import { runWithOptionalTransaction } from '../config/database';
import { Admission } from '../models/Admission.model';
import { Bed } from '../models/Bed.model';
import { Bill } from '../models/Bill.model';
import { Discharge, DischargeFinalStatus } from '../models/Discharge.model';
import { Patient } from '../models/Patient.model';
import { recalculateAndSaveBill } from './billing.service';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import { formatINRFromPaise, parsePagination } from '../utils/currency';

export async function listDischarges(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (query.overrideUsed !== undefined && query.overrideUsed !== '') {
    filter.overrideUsed = query.overrideUsed === 'true' || query.overrideUsed === true;
  }
  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matchingPatients = await Patient.find({
      $or: [
        { fullName: { $regex: escaped, $options: 'i' } },
        { uhid: { $regex: escaped, $options: 'i' } },
      ],
    })
      .select('_id')
      .lean();
    const patientIds = matchingPatients.map((p) => p._id);
    filter.$or = [
      { diagnosis: { $regex: escaped, $options: 'i' } },
      ...(patientIds.length > 0 ? [{ patientId: { $in: patientIds } }] : []),
    ];
  }

  const [items, total] = await Promise.all([
    Discharge.find(filter)
      .populate('patientId', 'uhid fullName age gender phone')
      .populate({
        path: 'admissionId',
        select: 'admissionNumber admissionAt department doctorId bedId status',
        populate: [
          { path: 'doctorId', select: 'name department' },
          {
            path: 'bedId',
            select: 'bedNumber wardId',
            populate: { path: 'wardId', select: 'name' },
          },
        ],
      })
      .populate('billId', 'billNumber grandTotal totalPaid outstandingBalance paymentStatus')
      .populate('approvedBy', 'name email role')
      .populate('dischargedBy', 'name email role')
      .sort({ dischargeAt: -1 })
      .skip(skip)
      .limit(limit),
    Discharge.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createDischarge(
  input: {
    admissionId: string;
    dischargeAt?: Date;
    diagnosis: string;
    summary: string;
    advice: string;
    followUp: string;
    finalStatus?: DischargeFinalStatus;
    overrideUsed?: boolean;
    overrideReason?: string;
  },
  currentUser: AuthenticatedUser
) {
  const admission = await Admission.findById(input.admissionId);
  if (!admission) {
    throw new AppError('Admission not found.', 404);
  }
  if (admission.status !== 'Admitted') {
    throw new AppError(
      `Admission ${admission.admissionNumber} is already ${admission.status}. Duplicate discharge is not permitted.`,
      409
    );
  }
  if (!admission.bedId) {
    throw new AppError('Admission does not have a valid bed allocation.', 400);
  }

  const existingDischarge = await Discharge.findOne({ admissionId: admission._id });
  if (existingDischarge) {
    throw new AppError('Discharge record already exists for this admission.', 409);
  }

  const bill = await Bill.findOne({ admissionId: admission._id });
  if (!bill) {
    throw new AppError(
      'Final bill has not been generated for this admission. Generate and calculate the bill before initiating discharge.',
      400
    );
  }

  // Always recalculate final bill totals from payment ledger before discharge
  await recalculateAndSaveBill(bill);

  const overrideUsed = Boolean(input.overrideUsed);
  if (bill.outstandingBalance > 0) {
    if (!overrideUsed) {
      throw new AppError(
        `Discharge blocked: Patient has an outstanding balance of ${formatINRFromPaise(
          bill.outstandingBalance
        )}. Settle the dues or request an authorized Admin override.`,
        400,
        [{ field: 'overrideUsed', message: 'Outstanding balance must be zero before discharge' }]
      );
    }

    if (currentUser.role !== 'ADMIN') {
      throw new AppError(
        'Access denied. Only an Admin can authorize a discharge override with pending dues.',
        403
      );
    }

    if (!input.overrideReason || input.overrideReason.trim().length < 5) {
      throw new AppError(
        'A mandatory audit reason (minimum 5 characters) is required for an Admin discharge override.',
        400,
        [{ field: 'overrideReason', message: 'Override reason is required' }]
      );
    }
  }

  const resolvedFinalStatus: DischargeFinalStatus =
    overrideUsed && bill.outstandingBalance > 0
      ? 'Completed with Admin Override'
      : input.finalStatus ?? 'Completed';

  const dischargeDoc = await runWithOptionalTransaction(async (session) => {
    const [createdDischarge] = await Discharge.create(
      [
        {
          admissionId: admission._id,
          patientId: admission.patientId,
          billId: bill._id,
          dischargeAt: input.dischargeAt ?? new Date(),
          diagnosis: input.diagnosis,
          summary: input.summary,
          advice: input.advice,
          followUp: input.followUp,
          finalStatus: resolvedFinalStatus,
          overrideUsed: overrideUsed && bill.outstandingBalance > 0,
          overrideReason:
            overrideUsed && bill.outstandingBalance > 0 ? input.overrideReason?.trim() : '',
          approvedBy:
            overrideUsed && bill.outstandingBalance > 0 ? currentUser.id : null,
          outstandingAtDischarge: bill.outstandingBalance,
          dischargedBy: currentUser.id,
        },
      ],
      { session: session ?? undefined }
    );

    const updatedAdmission = await Admission.findOneAndUpdate(
      { _id: admission._id, status: 'Admitted' },
      { $set: { status: 'Discharged' } },
      { new: true, session: session ?? undefined }
    );

    if (!updatedAdmission) {
      if (!session) {
        await Discharge.deleteOne({ _id: createdDischarge._id });
      }
      throw new AppError('Admission was already discharged concurrently.', 409);
    }

    const releasedBed = await Bed.findOneAndUpdate(
      { _id: admission.bedId },
      {
        $set: {
          status: 'Available',
          currentAdmissionId: null,
          currentPatientId: null,
        },
      },
      { new: true, session: session ?? undefined }
    );

    if (!releasedBed) {
      if (!session) {
        await Admission.updateOne({ _id: admission._id }, { $set: { status: 'Admitted' } });
        await Discharge.deleteOne({ _id: createdDischarge._id });
      }
      throw new AppError('Failed to release allocated bed during discharge.', 500);
    }

    return createdDischarge;
  });

  return Discharge.findById(dischargeDoc._id)
    .populate('patientId', 'uhid fullName age gender phone')
    .populate({
      path: 'admissionId',
      populate: [
        { path: 'doctorId', select: 'name department speciality' },
        { path: 'bedId', populate: { path: 'wardId', select: 'name type floor' } },
      ],
    })
    .populate('billId', 'billNumber grandTotal totalPaid outstandingBalance paymentStatus')
    .populate('approvedBy', 'name email role')
    .populate('dischargedBy', 'name email role');
}
