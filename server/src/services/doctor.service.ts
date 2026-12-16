import { Appointment } from '../models/Appointment.model';
import { Doctor } from '../models/Doctor.model';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import { parsePagination } from '../utils/currency';

export async function listDoctors(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (query.department && typeof query.department === 'string') {
    filter.department = query.department;
  }
  if (query.active !== undefined && query.active !== '') {
    filter.active = query.active === 'true' || query.active === true;
  }
  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { department: { $regex: escaped, $options: 'i' } },
      { speciality: { $regex: escaped, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    Doctor.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    Doctor.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createDoctor(input: Record<string, unknown>) {
  const email = String(input.email ?? '').toLowerCase();
  const existing = await Doctor.findOne({ email });
  if (existing) {
    throw new AppError('A doctor with this email already exists.', 409, [
      { field: 'email', message: 'Email already registered' },
    ]);
  }
  return Doctor.create(input);
}

export async function getDoctorById(id: string) {
  const doctor = await Doctor.findById(id);
  if (!doctor) {
    throw new AppError('Doctor not found.', 404);
  }
  return doctor;
}

export async function updateDoctor(id: string, input: Record<string, unknown>) {
  const doctor = await Doctor.findByIdAndUpdate(id, input, {
    new: true,
    runValidators: true,
  });
  if (!doctor) {
    throw new AppError('Doctor not found.', 404);
  }
  return doctor;
}

export async function getDoctorAppointments(
  id: string,
  query: Record<string, unknown>,
  currentUser: AuthenticatedUser
) {
  if (currentUser.role === 'DOCTOR' && (!currentUser.doctorId || currentUser.doctorId !== id)) {
    throw new AppError('Access denied. You can only view your own assigned appointments.', 403);
  }
  await getDoctorById(id);
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = { doctorId: id };

  if (query.date && typeof query.date === 'string') {
    filter.appointmentDateKey = query.date;
  }
  if (query.status && typeof query.status === 'string') {
    filter.status = query.status;
  }

  const [items, total] = await Promise.all([
    Appointment.find(filter)
      .populate('patientId', 'uhid fullName age gender phone')
      .sort({ appointmentDate: -1, timeSlot: 1 })
      .skip(skip)
      .limit(limit),
    Appointment.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}
