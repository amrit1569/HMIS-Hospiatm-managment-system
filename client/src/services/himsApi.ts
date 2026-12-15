import { apiClient } from './api';
import {
  Admission,
  ApiResponse,
  Appointment,
  AuthUser,
  Bed,
  Bill,
  Consultation,
  DashboardStatsResponse,
  Discharge,
  Doctor,
  HospitalSettings,
  LabRequest,
  Patient,
  Payment,
  Ward,
} from '@/types/hims';

export const authApi = {
  login: async (payload: { email: string; password: string }) => {
    const { data } = await apiClient.post<ApiResponse<{ token: string; user: AuthUser }>>(
      '/auth/login',
      payload
    );
    return data.data;
  },
  logout: async () => {
    await apiClient.post('/auth/logout');
  },
  me: async () => {
    const { data } = await apiClient.get<ApiResponse<{ user: AuthUser }>>('/auth/me');
    return data.data.user;
  },
};

export const usersApi = {
  list: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<AuthUser[]>>('/users', { params });
    return data;
  },
  create: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ user: AuthUser }>>('/users', payload);
    return data.data.user;
  },
  update: async (id: string, payload: Record<string, unknown>) => {
    const { data } = await apiClient.patch<ApiResponse<{ user: AuthUser }>>(`/users/${id}`, payload);
    return data.data.user;
  },
};

export const patientsApi = {
  list: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<Patient[]>>('/patients', { params });
    return data;
  },
  create: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ patient: Patient }>>('/patients', payload);
    return data.data.patient;
  },
  get: async (id: string) => {
    const { data } = await apiClient.get<ApiResponse<{ patient: Patient }>>(`/patients/${id}`);
    return data.data.patient;
  },
  update: async (id: string, payload: Record<string, unknown>) => {
    const { data } = await apiClient.put<ApiResponse<{ patient: Patient }>>(
      `/patients/${id}`,
      payload
    );
    return data.data.patient;
  },
  history: async (id: string) => {
    const { data } = await apiClient.get<
      ApiResponse<{
        patient: Patient;
        appointments: Appointment[];
        consultations: Consultation[];
        admissions: Admission[];
        bills: Bill[];
        payments: Payment[];
        discharges: Discharge[];
        labRequests: LabRequest[];
      }>
    >(`/patients/${id}/history`);
    return data.data;
  },
};

export const doctorsApi = {
  list: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<Doctor[]>>('/doctors', { params });
    return data;
  },
  create: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ doctor: Doctor }>>('/doctors', payload);
    return data.data.doctor;
  },
  get: async (id: string) => {
    const { data } = await apiClient.get<ApiResponse<{ doctor: Doctor }>>(`/doctors/${id}`);
    return data.data.doctor;
  },
  update: async (id: string, payload: Record<string, unknown>) => {
    const { data } = await apiClient.put<ApiResponse<{ doctor: Doctor }>>(`/doctors/${id}`, payload);
    return data.data.doctor;
  },
  appointments: async (id: string, params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<Appointment[]>>(
      `/doctors/${id}/appointments`,
      { params }
    );
    return data;
  },
};

export const appointmentsApi = {
  list: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<Appointment[]>>('/appointments', { params });
    return data;
  },
  create: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ appointment: Appointment }>>(
      '/appointments',
      payload
    );
    return data.data.appointment;
  },
  get: async (id: string) => {
    const { data } = await apiClient.get<
      ApiResponse<{ appointment: Appointment; consultation: Consultation | null }>
    >(`/appointments/${id}`);
    return data.data;
  },
  updateStatus: async (id: string, status: string, cancellationReason?: string) => {
    const { data } = await apiClient.patch<ApiResponse<{ appointment: Appointment }>>(
      `/appointments/${id}/status`,
      { status, cancellationReason }
    );
    return data.data.appointment;
  },
  cancel: async (id: string, cancellationReason?: string) => {
    const { data } = await apiClient.patch<ApiResponse<{ appointment: Appointment }>>(
      `/appointments/${id}/cancel`,
      { cancellationReason }
    );
    return data.data.appointment;
  },
};

export const consultationsApi = {
  list: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<Consultation[]>>('/consultations', { params });
    return data;
  },
  create: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ consultation: Consultation }>>(
      '/consultations',
      payload
    );
    return data.data.consultation;
  },
  get: async (id: string) => {
    const { data } = await apiClient.get<ApiResponse<{ consultation: Consultation }>>(
      `/consultations/${id}`
    );
    return data.data.consultation;
  },
  update: async (id: string, payload: Record<string, unknown>) => {
    const { data } = await apiClient.put<ApiResponse<{ consultation: Consultation }>>(
      `/consultations/${id}`,
      payload
    );
    return data.data.consultation;
  },
};

export const wardsBedsApi = {
  listWards: async () => {
    const { data } = await apiClient.get<ApiResponse<Ward[]>>('/wards');
    return data.data;
  },
  createWard: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ ward: Ward }>>('/wards', payload);
    return data.data.ward;
  },
  listBeds: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<Bed[]>>('/beds', { params });
    return data;
  },
  createBed: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ bed: Bed }>>('/beds', payload);
    return data.data.bed;
  },
  updateBedStatus: async (id: string, status: string, notes?: string) => {
    const { data } = await apiClient.patch<ApiResponse<{ bed: Bed }>>(`/beds/${id}/status`, {
      status,
      notes,
    });
    return data.data.bed;
  },
  allocateBed: async (id: string, admissionId: string) => {
    const { data } = await apiClient.post<ApiResponse<{ bed: Bed }>>(`/beds/${id}/allocate`, {
      admissionId,
    });
    return data.data.bed;
  },
  releaseBed: async (id: string) => {
    const { data } = await apiClient.post<ApiResponse<{ bed: Bed }>>(`/beds/${id}/release`);
    return data.data.bed;
  },
};

export const admissionsApi = {
  list: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<Admission[]>>('/admissions', { params });
    return data;
  },
  create: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ admission: Admission }>>(
      '/admissions',
      payload
    );
    return data.data.admission;
  },
  get: async (id: string) => {
    const { data } = await apiClient.get<
      ApiResponse<{ admission: Admission; bill: Bill | null; discharge: Discharge | null }>
    >(`/admissions/${id}`);
    return data.data;
  },
  addNursingNote: async (id: string, payload: { note: string; vitalsSummary?: string }) => {
    const { data } = await apiClient.post<
      ApiResponse<{ admission: Admission; bill: Bill | null; discharge: Discharge | null }>
    >(`/admissions/${id}/nursing-notes`, payload);
    return data.data;
  },
};

export const billsApi = {
  list: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<Bill[]>>('/bills', { params });
    return data;
  },
  create: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ bill: Bill; payments: Payment[] }>>(
      '/bills',
      payload
    );
    return data.data;
  },
  get: async (id: string) => {
    const { data } = await apiClient.get<ApiResponse<{ bill: Bill; payments: Payment[] }>>(
      `/bills/${id}`
    );
    return data.data;
  },
  addItem: async (id: string, payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ bill: Bill; payments: Payment[] }>>(
      `/bills/${id}/items`,
      payload
    );
    return data.data;
  },
  updateItem: async (id: string, itemId: string, payload: Record<string, unknown>) => {
    const { data } = await apiClient.patch<ApiResponse<{ bill: Bill; payments: Payment[] }>>(
      `/bills/${id}/items/${itemId}`,
      payload
    );
    return data.data;
  },
  deleteItem: async (id: string, itemId: string) => {
    const { data } = await apiClient.delete<ApiResponse<{ bill: Bill; payments: Payment[] }>>(
      `/bills/${id}/items/${itemId}`
    );
    return data.data;
  },
  updateFinancials: async (
    id: string,
    payload: { discount?: number; tax?: number; taxPercent?: number }
  ) => {
    const { data } = await apiClient.patch<ApiResponse<{ bill: Bill; payments: Payment[] }>>(
      `/bills/${id}/financials`,
      payload
    );
    return data.data;
  },
};

export const paymentsApi = {
  list: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<Payment[]>>('/payments', { params });
    return data;
  },
  create: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ payment: Payment; bill: Bill }>>(
      '/payments',
      payload
    );
    return data.data;
  },
  forBill: async (billId: string) => {
    const { data } = await apiClient.get<ApiResponse<Payment[]>>(`/bills/${billId}/payments`);
    return data.data;
  },
};

export const dischargesApi = {
  list: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<Discharge[]>>('/discharges', { params });
    return data;
  },
  create: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ discharge: Discharge }>>(
      '/discharges',
      payload
    );
    return data.data.discharge;
  },
};

export const labApi = {
  list: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<LabRequest[]>>('/lab-requests', { params });
    return data;
  },
  create: async (payload: Record<string, unknown>) => {
    const { data } = await apiClient.post<ApiResponse<{ labRequest: LabRequest }>>(
      '/lab-requests',
      payload
    );
    return data.data.labRequest;
  },
  update: async (id: string, payload: { status: string; resultSummary?: string }) => {
    const { data } = await apiClient.patch<ApiResponse<{ labRequest: LabRequest }>>(
      `/lab-requests/${id}`,
      payload
    );
    return data.data.labRequest;
  },
};

export const dashboardApi = {
  stats: async () => {
    const { data } = await apiClient.get<ApiResponse<DashboardStatsResponse>>('/dashboard/stats');
    return data.data;
  },
  appointments: async () => {
    const { data } = await apiClient.get<
      ApiResponse<{
        todayKey: string;
        todayAppointments: Appointment[];
        upcomingAppointments: Appointment[];
      }>
    >('/dashboard/appointments');
    return data.data;
  },
  recentActivities: async () => {
    const { data } = await apiClient.get<
      ApiResponse<{
        recentPatients: Patient[];
        recentAdmissions: Admission[];
        recentDischarges: Discharge[];
        recentPayments: Payment[];
      }>
    >('/dashboard/recent-activities');
    return data.data;
  },
};

export const reportsApi = {
  patients: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<{ total: number; items: Patient[] }>>(
      '/reports/patients',
      { params }
    );
    return data.data;
  },
  appointments: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<{ total: number; items: Appointment[] }>>(
      '/reports/appointments',
      { params }
    );
    return data.data;
  },
  admissions: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<{ total: number; items: Admission[] }>>(
      '/reports/admissions',
      { params }
    );
    return data.data;
  },
  bedOccupancy: async () => {
    const { data } = await apiClient.get<
      ApiResponse<{
        stats: {
          total: number;
          available: number;
          occupied: number;
          cleaning: number;
          maintenance: number;
        };
        items: Bed[];
      }>
    >('/reports/bed-occupancy');
    return data.data;
  },
  revenue: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<
      ApiResponse<{ total: number; totalCollected: number; items: Payment[] }>
    >('/reports/revenue', { params });
    return data.data;
  },
  outstandingDues: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<
      ApiResponse<{ total: number; totalOutstanding: number; items: Bill[] }>
    >('/reports/outstanding-dues', { params });
    return data.data;
  },
  discharges: async (params?: Record<string, unknown>) => {
    const { data } = await apiClient.get<ApiResponse<{ total: number; items: Discharge[] }>>(
      '/reports/discharges',
      { params }
    );
    return data.data;
  },
};

export const settingsApi = {
  get: async () => {
    const { data } = await apiClient.get<ApiResponse<{ settings: HospitalSettings }>>('/settings');
    return data.data.settings;
  },
  update: async (payload: Partial<HospitalSettings>) => {
    const { data } = await apiClient.put<ApiResponse<{ settings: HospitalSettings }>>(
      '/settings',
      payload
    );
    return data.data.settings;
  },
};
