export type UserRole = 'ADMIN' | 'RECEPTION' | 'DOCTOR' | 'NURSE' | 'BILLING' | 'LAB';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta;
  errors?: Array<{ field?: string; message: string }>;
}

export interface AuthUser {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: UserRole;
  doctorId?: string | { _id: string; name: string; department: string; speciality: string } | null;
  active: boolean;
  permissions: string[];
  createdAt?: string;
}

export interface EmergencyContact {
  name: string;
  relation: string;
  phone: string;
}

export interface Patient {
  _id: string;
  uhid: string;
  fullName: string;
  dateOfBirth?: string | null;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  phone: string;
  email?: string;
  bloodGroup?: string;
  address: string;
  emergencyContact: EmergencyContact;
  allergies?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DoctorAvailability {
  days: string[];
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
}

export interface Doctor {
  _id: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  speciality: string;
  qualification: string;
  availability: DoctorAvailability;
  consultationFee: number; // paise
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AppointmentStatus = 'Booked' | 'Confirmed' | 'Checked-in' | 'Completed' | 'Cancelled';

export interface Appointment {
  _id: string;
  appointmentNumber: string;
  patientId: Patient | string;
  doctorId: Doctor | string;
  department: string;
  appointmentDate: string;
  appointmentDateKey: string;
  timeSlot: string;
  reason: string;
  status: AppointmentStatus;
  cancellationReason?: string;
  createdAt: string;
}

export interface PrescriptionItem {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export interface Vitals {
  bp?: string;
  temperature?: string;
  pulse?: number;
  spo2?: number;
  weight?: number;
}

export interface Consultation {
  _id: string;
  appointmentId: Appointment | string;
  patientId: Patient | string;
  doctorId: Doctor | string;
  symptoms: string;
  diagnosis: string;
  clinicalNotes: string;
  advice: string;
  vitals?: Vitals;
  prescriptionItems: PrescriptionItem[];
  labTestsRequested: string[];
  createdAt: string;
  updatedAt: string;
}

export type WardType =
  | 'General'
  | 'Semi-Private'
  | 'Private'
  | 'ICU'
  | 'Emergency'
  | 'Pediatric'
  | 'Maternity';

export interface Ward {
  _id: string;
  name: string;
  type: WardType;
  floor: string;
  dailyRate: number; // paise
  description: string;
  active: boolean;
  bedSummary?: {
    total: number;
    Available: number;
    Occupied: number;
    Cleaning: number;
    Maintenance: number;
  };
}

export type BedStatus = 'Available' | 'Occupied' | 'Cleaning' | 'Maintenance';
export type BedType = 'Standard' | 'Semi-Private' | 'Private' | 'ICU' | 'Pediatric' | 'Isolation';

export interface Bed {
  _id: string;
  wardId: Ward | string;
  bedNumber: string;
  type: BedType;
  status: BedStatus;
  dailyRate: number; // paise
  currentAdmissionId?: Admission | string | null;
  currentPatientId?: Patient | string | null;
  notes?: string;
}

export interface NursingNote {
  _id: string;
  note: string;
  vitalsSummary?: string;
  recordedBy: string;
  recordedByName: string;
  recordedAt: string;
}

export interface Admission {
  _id: string;
  admissionNumber: string;
  patientId: Patient | string;
  doctorId: Doctor | string;
  department: string;
  bedId: Bed | string;
  admissionAt: string;
  admissionReason: string;
  status: 'Admitted' | 'Discharged';
  nursingNotes: NursingNote[];
  createdAt: string;
}

export type BillItemCategory =
  | 'Consultation'
  | 'Room/Bed'
  | 'Procedure'
  | 'Lab'
  | 'Pharmacy'
  | 'Other';

export interface BillItem {
  _id: string;
  description: string;
  category: BillItemCategory;
  quantity: number;
  unitPrice: number; // paise
  total: number; // paise
  addedAt: string;
}

export interface Bill {
  _id: string;
  patientId: Patient | string;
  admissionId: Admission | string;
  billNumber: string;
  items: BillItem[];
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  totalPaid: number;
  outstandingBalance: number;
  paymentStatus: 'Unpaid' | 'Partially Paid' | 'Paid';
  createdAt: string;
  updatedAt: string;
}

export type PaymentMode = 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';

export interface Payment {
  _id: string;
  billId: Bill | string;
  patientId: Patient | string;
  amount: number; // paise
  mode: PaymentMode;
  paidAt: string;
  reference: string;
  notes?: string;
  receivedBy?: { _id: string; name: string; role: UserRole } | string;
}

export interface Discharge {
  _id: string;
  admissionId: Admission | string;
  patientId: Patient | string;
  billId: Bill | string;
  dischargeAt: string;
  diagnosis: string;
  summary: string;
  advice: string;
  followUp: string;
  finalStatus: 'Completed' | 'Completed with Admin Override' | 'Against Medical Advice';
  overrideUsed: boolean;
  overrideReason?: string;
  approvedBy?: { _id: string; name: string; role: UserRole } | string | null;
  outstandingAtDischarge: number;
  dischargedBy?: { _id: string; name: string; role: UserRole } | string;
}

export type LabRequestStatus =
  | 'Requested'
  | 'Sample Collected'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled';

export interface LabRequest {
  _id: string;
  requestNumber: string;
  patientId: Patient | string;
  doctorId: Doctor | string;
  testName: string;
  category: string;
  priority: 'Routine' | 'Urgent';
  status: LabRequestStatus;
  resultSummary?: string;
  createdAt: string;
}

export interface HospitalSettings {
  _id: string;
  hospitalName: string;
  hospitalCode: string;
  address: string;
  phone: string;
  email: string;
  defaultTaxPercent: number;
  currency: string;
  defaultConsultationFee: number;
}

export interface DashboardStatsResponse {
  summary: {
    totalPatients: number;
    todayAppointments: number;
    totalDoctors: number;
    activeDoctors: number;
    totalBeds: number;
    occupiedBeds: number;
    availableBeds: number;
    cleaningBeds: number;
    maintenanceBeds: number;
    occupancyRatePercent: number;
    activeAdmissions: number;
    pendingDues: number;
    unpaidBillCount: number;
    totalRevenueCollected: number;
    todayDischarges: number;
  };
  charts: {
    appointmentStatus: Array<{ status: string; count: number }>;
    bedOccupancyByWard: Array<{
      ward: string;
      available: number;
      occupied: number;
      cleaning: number;
      maintenance: number;
      total: number;
    }>;
    revenueByMode: Array<{ mode: string; amount: number; count: number }>;
  };
}
