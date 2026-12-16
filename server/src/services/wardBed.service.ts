import { Admission } from '../models/Admission.model';
import { Bed, BedStatus, BedType } from '../models/Bed.model';
import { Ward, WardType } from '../models/Ward.model';
import { AppError } from '../utils/AppError';
import { parsePagination } from '../utils/currency';

export async function listWards() {
  const wards = await Ward.find({ active: true }).sort({ name: 1 }).lean();
  const bedCounts = await Bed.aggregate([
    {
      $group: {
        _id: { wardId: '$wardId', status: '$status' },
        count: { $sum: 1 },
      },
    },
  ]);

  const summaryMap = new Map<
    string,
    { total: number; Available: number; Occupied: number; Cleaning: number; Maintenance: number }
  >();

  for (const row of bedCounts) {
    const wardId = String(row._id.wardId);
    const status = row._id.status as BedStatus;
    if (!summaryMap.has(wardId)) {
      summaryMap.set(wardId, { total: 0, Available: 0, Occupied: 0, Cleaning: 0, Maintenance: 0 });
    }
    const entry = summaryMap.get(wardId)!;
    entry[status] = row.count;
    entry.total += row.count;
  }

  return wards.map((ward) => ({
    ...ward,
    bedSummary: summaryMap.get(String(ward._id)) ?? {
      total: 0,
      Available: 0,
      Occupied: 0,
      Cleaning: 0,
      Maintenance: 0,
    },
  }));
}

export async function createWard(input: {
  name: string;
  type: WardType;
  floor: string;
  dailyRate: number;
  description?: string;
}) {
  const escapedName = input.name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const existing = await Ward.findOne({ name: new RegExp(`^${escapedName}$`, 'i') });
  if (existing) {
    throw new AppError('A ward with this name already exists.', 409, [
      { field: 'name', message: 'Ward name already exists' },
    ]);
  }
  return Ward.create(input);
}

export async function listBeds(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination({ ...query, limit: query.limit ?? 100 });
  const filter: Record<string, unknown> = {};

  if (query.wardId && typeof query.wardId === 'string') {
    filter.wardId = query.wardId;
  }
  if (query.status && typeof query.status === 'string') {
    filter.status = query.status;
  }
  if (query.type && typeof query.type === 'string') {
    filter.type = query.type;
  }
  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.bedNumber = { $regex: escaped, $options: 'i' };
  }

  const [items, total] = await Promise.all([
    Bed.find(filter)
      .populate('wardId', 'name type floor dailyRate')
      .populate('currentPatientId', 'uhid fullName gender age phone')
      .populate('currentAdmissionId', 'admissionNumber admissionAt department status')
      .sort({ wardId: 1, bedNumber: 1 })
      .skip(skip)
      .limit(limit),
    Bed.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createBed(input: {
  wardId: string;
  bedNumber: string;
  type: BedType;
  status?: BedStatus;
  dailyRate?: number;
  notes?: string;
}) {
  const ward = await Ward.findById(input.wardId);
  if (!ward) {
    throw new AppError('Selected ward does not exist.', 404, [
      { field: 'wardId', message: 'Ward not found' },
    ]);
  }

  const normalizedBedNumber = input.bedNumber.trim().toUpperCase();
  const duplicate = await Bed.findOne({ wardId: input.wardId, bedNumber: normalizedBedNumber });
  if (duplicate) {
    throw new AppError(
      `Bed ${normalizedBedNumber} already exists in ${ward.name}.`,
      409,
      [{ field: 'bedNumber', message: 'Duplicate bed number in ward' }]
    );
  }

  const bed = await Bed.create({
    wardId: input.wardId,
    bedNumber: normalizedBedNumber,
    type: input.type,
    status: input.status ?? 'Available',
    dailyRate: input.dailyRate ?? ward.dailyRate,
    notes: input.notes ?? '',
  });

  return Bed.findById(bed._id).populate('wardId', 'name type floor dailyRate');
}

export async function updateBedStatus(
  bedId: string,
  status: 'Available' | 'Cleaning' | 'Maintenance',
  notes?: string
) {
  const bed = await Bed.findById(bedId);
  if (!bed) {
    throw new AppError('Bed not found.', 404);
  }

  if (bed.status === 'Occupied' || bed.currentAdmissionId) {
    const activeAdm = bed.currentAdmissionId
      ? await Admission.findOne({ _id: bed.currentAdmissionId, status: 'Admitted' })
      : null;
    if (activeAdm || bed.status === 'Occupied') {
      throw new AppError(
        'Cannot manually change status of an Occupied bed. Complete patient discharge first.',
        409
      );
    }
  }

  bed.status = status;
  if (notes !== undefined) {
    bed.notes = notes;
  }
  await bed.save();

  return Bed.findById(bed._id)
    .populate('wardId', 'name type floor dailyRate')
    .populate('currentPatientId', 'uhid fullName gender age phone');
}

export async function allocateBedToAdmission(bedId: string, admissionId: string) {
  const admission = await Admission.findById(admissionId);
  if (!admission) {
    throw new AppError('Admission not found.', 404);
  }
  if (admission.status !== 'Admitted') {
    throw new AppError('Cannot allocate a bed to a discharged admission.', 400);
  }
  if (String(admission.bedId) === bedId) {
    return Bed.findById(bedId)
      .populate('wardId', 'name type floor dailyRate')
      .populate('currentPatientId', 'uhid fullName gender age phone');
  }

  // Atomically claim the target bed ONLY if its status is Available
  const claimedBed = await Bed.findOneAndUpdate(
    { _id: bedId, status: 'Available' },
    {
      $set: {
        status: 'Occupied',
        currentAdmissionId: admission._id,
        currentPatientId: admission.patientId,
      },
    },
    { new: true }
  );

  if (!claimedBed) {
    const existingBed = await Bed.findById(bedId);
    if (!existingBed) {
      throw new AppError('Target bed not found.', 404);
    }
    throw new AppError(
      `Bed ${existingBed.bedNumber} is currently ${existingBed.status} and cannot be allocated.`,
      409
    );
  }

  const previousBedId = admission.bedId;
  try {
    admission.bedId = claimedBed._id;
    await admission.save();

    if (previousBedId) {
      await Bed.findOneAndUpdate(
        { _id: previousBedId, currentAdmissionId: admission._id },
        {
          $set: {
            status: 'Available',
            currentAdmissionId: null,
            currentPatientId: null,
          },
        }
      );
    }
  } catch (err) {
    // Compensate by releasing newly claimed bed on failure
    await Bed.findOneAndUpdate(
      { _id: claimedBed._id, currentAdmissionId: admission._id },
      {
        $set: {
          status: 'Available',
          currentAdmissionId: null,
          currentPatientId: null,
        },
      }
    );
    throw err;
  }

  return Bed.findById(claimedBed._id)
    .populate('wardId', 'name type floor dailyRate')
    .populate('currentPatientId', 'uhid fullName gender age phone')
    .populate('currentAdmissionId', 'admissionNumber admissionAt department status');
}

export async function releaseBed(bedId: string) {
  const bed = await Bed.findById(bedId);
  if (!bed) {
    throw new AppError('Bed not found.', 404);
  }

  const activeAdmission = await Admission.findOne({ bedId: bed._id, status: 'Admitted' });
  if (activeAdmission) {
    throw new AppError(
      `Bed ${bed.bedNumber} is assigned to active admission ${activeAdmission.admissionNumber}. Complete discharge before releasing this bed.`,
      409
    );
  }

  bed.status = 'Available';
  bed.currentAdmissionId = null;
  bed.currentPatientId = null;
  await bed.save();

  return Bed.findById(bed._id).populate('wardId', 'name type floor dailyRate');
}
