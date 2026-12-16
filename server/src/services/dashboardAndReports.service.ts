import { Admission } from '../models/Admission.model';
import { ACTIVE_APPOINTMENT_STATUSES, Appointment } from '../models/Appointment.model';
import { Bed } from '../models/Bed.model';
import { Bill } from '../models/Bill.model';
import { Discharge } from '../models/Discharge.model';
import { Doctor } from '../models/Doctor.model';
import { Patient } from '../models/Patient.model';
import { Payment } from '../models/Payment.model';

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTodayBounds(): { start: Date; end: Date } {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

function buildDateRange(from?: unknown, to?: unknown): { $gte?: Date; $lte?: Date } | null {
  const range: { $gte?: Date; $lte?: Date } = {};
  if (typeof from === 'string' && from) {
    const start = new Date(from);
    if (!Number.isNaN(start.getTime())) {
      start.setHours(0, 0, 0, 0);
      range.$gte = start;
    }
  }
  if (typeof to === 'string' && to) {
    const end = new Date(to);
    if (!Number.isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
      range.$lte = end;
    }
  }
  return Object.keys(range).length > 0 ? range : null;
}

export async function getDashboardStats() {
  const todayKey = getTodayDateKey();
  const { start, end } = getTodayBounds();

  const [
    totalPatients,
    todayAppointments,
    totalDoctors,
    activeDoctors,
    bedStatusAgg,
    activeAdmissions,
    pendingDuesAgg,
    totalRevenueAgg,
    todayDischarges,
    appointmentStatusAgg,
    wardOccupancyAgg,
    revenueByModeAgg,
  ] = await Promise.all([
    Patient.countDocuments(),
    Appointment.countDocuments({ appointmentDateKey: todayKey }),
    Doctor.countDocuments(),
    Doctor.countDocuments({ active: true }),
    Bed.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Admission.countDocuments({ status: 'Admitted' }),
    Bill.aggregate([
      { $match: { outstandingBalance: { $gt: 0 } } },
      {
        $group: {
          _id: null,
          pendingDues: { $sum: '$outstandingBalance' },
          unpaidBillCount: { $sum: 1 },
        },
      },
    ]),
    Payment.aggregate([
      { $group: { _id: null, totalRevenue: { $sum: '$amount' }, totalPayments: { $sum: 1 } } },
    ]),
    Discharge.countDocuments({ dischargeAt: { $gte: start, $lte: end } }),
    Appointment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Bed.aggregate([
      {
        $lookup: {
          from: 'wards',
          localField: 'wardId',
          foreignField: '_id',
          as: 'ward',
        },
      },
      { $unwind: '$ward' },
      {
        $group: {
          _id: '$ward.name',
          available: { $sum: { $cond: [{ $eq: ['$status', 'Available'] }, 1, 0] } },
          occupied: { $sum: { $cond: [{ $eq: ['$status', 'Occupied'] }, 1, 0] } },
          cleaning: { $sum: { $cond: [{ $eq: ['$status', 'Cleaning'] }, 1, 0] } },
          maintenance: { $sum: { $cond: [{ $eq: ['$status', 'Maintenance'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Payment.aggregate([
      { $group: { _id: '$mode', amount: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { amount: -1 } },
    ]),
  ]);

  const bedMap = new Map<string, number>();
  for (const row of bedStatusAgg) {
    bedMap.set(row._id, row.count);
  }
  const availableBeds = bedMap.get('Available') ?? 0;
  const occupiedBeds = bedMap.get('Occupied') ?? 0;
  const cleaningBeds = bedMap.get('Cleaning') ?? 0;
  const maintenanceBeds = bedMap.get('Maintenance') ?? 0;
  const totalBeds = availableBeds + occupiedBeds + cleaningBeds + maintenanceBeds;

  return {
    summary: {
      totalPatients,
      todayAppointments,
      totalDoctors,
      activeDoctors,
      totalBeds,
      occupiedBeds,
      availableBeds,
      cleaningBeds,
      maintenanceBeds,
      occupancyRatePercent: totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0,
      activeAdmissions,
      pendingDues: pendingDuesAgg[0]?.pendingDues ?? 0,
      unpaidBillCount: pendingDuesAgg[0]?.unpaidBillCount ?? 0,
      totalRevenueCollected: totalRevenueAgg[0]?.totalRevenue ?? 0,
      todayDischarges,
    },
    charts: {
      appointmentStatus: appointmentStatusAgg.map((row) => ({
        status: row._id,
        count: row.count,
      })),
      bedOccupancyByWard: wardOccupancyAgg.map((row) => ({
        ward: row._id,
        available: row.available,
        occupied: row.occupied,
        cleaning: row.cleaning,
        maintenance: row.maintenance,
        total: row.total,
      })),
      revenueByMode: revenueByModeAgg.map((row) => ({
        mode: row._id,
        amount: row.amount,
        count: row.count,
      })),
    },
  };
}

export async function getDashboardAppointments() {
  const todayKey = getTodayDateKey();
  const [todayList, upcomingList] = await Promise.all([
    Appointment.find({ appointmentDateKey: todayKey })
      .populate('patientId', 'uhid fullName phone gender age')
      .populate('doctorId', 'name department speciality')
      .sort({ timeSlot: 1 })
      .limit(15),
    Appointment.find({
      appointmentDateKey: { $gte: todayKey },
      status: { $in: ACTIVE_APPOINTMENT_STATUSES },
    })
      .populate('patientId', 'uhid fullName phone gender age')
      .populate('doctorId', 'name department speciality')
      .sort({ appointmentDateKey: 1, timeSlot: 1 })
      .limit(15),
  ]);

  return { todayKey, todayAppointments: todayList, upcomingAppointments: upcomingList };
}

export async function getDashboardRecentActivities() {
  const [recentPatients, recentAdmissions, recentDischarges, recentPayments] = await Promise.all([
    Patient.find().sort({ createdAt: -1 }).limit(6),
    Admission.find()
      .populate('patientId', 'uhid fullName')
      .populate('doctorId', 'name department')
      .populate({ path: 'bedId', select: 'bedNumber wardId', populate: { path: 'wardId', select: 'name' } })
      .sort({ admissionAt: -1 })
      .limit(6),
    Discharge.find()
      .populate('patientId', 'uhid fullName')
      .populate('admissionId', 'admissionNumber')
      .sort({ dischargeAt: -1 })
      .limit(6),
    Payment.find()
      .populate('patientId', 'uhid fullName')
      .populate('billId', 'billNumber')
      .sort({ paidAt: -1 })
      .limit(6),
  ]);

  return { recentPatients, recentAdmissions, recentDischarges, recentPayments };
}

export async function getPatientsReport(query: Record<string, unknown>) {
  const filter: Record<string, unknown> = {};
  const range = buildDateRange(query.from, query.to);
  if (range) filter.createdAt = range;
  if (query.gender && typeof query.gender === 'string') filter.gender = query.gender;
  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { uhid: { $regex: escaped, $options: 'i' } },
      { fullName: { $regex: escaped, $options: 'i' } },
      { phone: { $regex: escaped, $options: 'i' } },
    ];
  }
  const items = await Patient.find(filter).sort({ createdAt: -1 }).limit(200);
  return { total: items.length, items };
}

export async function getAppointmentsReport(query: Record<string, unknown>) {
  const filter: Record<string, unknown> = {};
  if (typeof query.from === 'string' && query.from) {
    filter.appointmentDateKey = { ...(filter.appointmentDateKey as object), $gte: query.from };
  }
  if (typeof query.to === 'string' && query.to) {
    filter.appointmentDateKey = { ...(filter.appointmentDateKey as object), $lte: query.to };
  }
  if (query.status && typeof query.status === 'string') filter.status = query.status;
  if (query.department && typeof query.department === 'string') filter.department = query.department;
  if (query.doctorId && typeof query.doctorId === 'string') filter.doctorId = query.doctorId;

  const items = await Appointment.find(filter)
    .populate('patientId', 'uhid fullName phone')
    .populate('doctorId', 'name department speciality')
    .sort({ appointmentDateKey: -1, timeSlot: 1 })
    .limit(200);
  return { total: items.length, items };
}

export async function getAdmissionsReport(query: Record<string, unknown>) {
  const filter: Record<string, unknown> = {};
  const range = buildDateRange(query.from, query.to);
  if (range) filter.admissionAt = range;
  if (query.status && typeof query.status === 'string') filter.status = query.status;
  if (query.department && typeof query.department === 'string') filter.department = query.department;

  const items = await Admission.find(filter)
    .populate('patientId', 'uhid fullName phone')
    .populate('doctorId', 'name department')
    .populate({ path: 'bedId', select: 'bedNumber type wardId', populate: { path: 'wardId', select: 'name' } })
    .sort({ admissionAt: -1 })
    .limit(200);
  return { total: items.length, items };
}

export async function getBedOccupancyReport() {
  const beds = await Bed.find()
    .populate('wardId', 'name type floor dailyRate')
    .populate('currentPatientId', 'uhid fullName phone')
    .populate('currentAdmissionId', 'admissionNumber admissionAt')
    .sort({ wardId: 1, bedNumber: 1 });

  const stats = {
    total: beds.length,
    available: beds.filter((b) => b.status === 'Available').length,
    occupied: beds.filter((b) => b.status === 'Occupied').length,
    cleaning: beds.filter((b) => b.status === 'Cleaning').length,
    maintenance: beds.filter((b) => b.status === 'Maintenance').length,
  };

  return { stats, items: beds };
}

export async function getRevenueReport(query: Record<string, unknown>) {
  const filter: Record<string, unknown> = {};
  const range = buildDateRange(query.from, query.to);
  if (range) filter.paidAt = range;
  if (query.mode && typeof query.mode === 'string') filter.mode = query.mode;

  const items = await Payment.find(filter)
    .populate('patientId', 'uhid fullName')
    .populate('billId', 'billNumber grandTotal')
    .populate('receivedBy', 'name role')
    .sort({ paidAt: -1 })
    .limit(200);

  const totalCollected = items.reduce((acc, p) => acc + p.amount, 0);
  return { total: items.length, totalCollected, items };
}

export async function getOutstandingDuesReport(query: Record<string, unknown>) {
  const filter: Record<string, unknown> = { outstandingBalance: { $gt: 0 } };
  const range = buildDateRange(query.from, query.to);
  if (range) filter.createdAt = range;

  const items = await Bill.find(filter)
    .populate('patientId', 'uhid fullName phone')
    .populate('admissionId', 'admissionNumber status admissionAt')
    .sort({ outstandingBalance: -1 })
    .limit(200);

  const totalOutstanding = items.reduce((acc, b) => acc + b.outstandingBalance, 0);
  return { total: items.length, totalOutstanding, items };
}

export async function getDischargesReport(query: Record<string, unknown>) {
  const filter: Record<string, unknown> = {};
  const range = buildDateRange(query.from, query.to);
  if (range) filter.dischargeAt = range;
  if (query.overrideUsed !== undefined && query.overrideUsed !== '') {
    filter.overrideUsed = query.overrideUsed === 'true' || query.overrideUsed === true;
  }

  const items = await Discharge.find(filter)
    .populate('patientId', 'uhid fullName phone')
    .populate('admissionId', 'admissionNumber admissionAt department')
    .populate('billId', 'billNumber grandTotal totalPaid outstandingBalance')
    .populate('approvedBy', 'name role')
    .sort({ dischargeAt: -1 })
    .limit(200);

  return { total: items.length, items };
}
