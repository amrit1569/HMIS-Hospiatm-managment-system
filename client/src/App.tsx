import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PERMISSIONS } from '@/config/permissions';
import { AuthProvider } from '@/context/AuthContext';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { AdmissionDetailsPage } from '@/pages/admissions/AdmissionDetailsPage';
import { AdmissionsPage } from '@/pages/admissions/AdmissionsPage';
import { AppointmentsPage } from '@/pages/appointments/AppointmentsPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { BedsPage } from '@/pages/beds/BedsPage';
import { BillDetailsPage } from '@/pages/billing/BillDetailsPage';
import { BillingPage } from '@/pages/billing/BillingPage';
import { ConsultationsPage } from '@/pages/consultations/ConsultationsPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { DischargePage } from '@/pages/discharge/DischargePage';
import { DoctorsPage } from '@/pages/doctors/DoctorsPage';
import { LabPage } from '@/pages/lab/LabPage';
import { PatientProfilePage } from '@/pages/patients/PatientProfilePage';
import { PatientsPage } from '@/pages/patients/PatientsPage';
import { PaymentsPage } from '@/pages/payments/PaymentsPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { UsersPage } from '@/pages/users/UsersPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route element={<ProtectedRoute />}>
                <Route element={<DashboardLayout />}>
                  <Route index element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={<DashboardPage />} />

                  <Route element={<ProtectedRoute requiredPermission={PERMISSIONS.PATIENTS_READ} />}>
                    <Route path="/patients" element={<PatientsPage />} />
                    <Route path="/patients/:id" element={<PatientProfilePage />} />
                  </Route>

                  <Route
                    element={<ProtectedRoute requiredPermission={PERMISSIONS.APPOINTMENTS_READ} />}
                  >
                    <Route path="/appointments" element={<AppointmentsPage />} />
                  </Route>

                  <Route element={<ProtectedRoute requiredPermission={PERMISSIONS.DOCTORS_READ} />}>
                    <Route path="/doctors" element={<DoctorsPage />} />
                  </Route>

                  <Route
                    element={<ProtectedRoute requiredPermission={PERMISSIONS.CONSULTATIONS_READ} />}
                  >
                    <Route path="/consultations" element={<ConsultationsPage />} />
                  </Route>

                  <Route
                    element={<ProtectedRoute requiredPermission={PERMISSIONS.ADMISSIONS_READ} />}
                  >
                    <Route path="/admissions" element={<AdmissionsPage />} />
                    <Route path="/admissions/:id" element={<AdmissionDetailsPage />} />
                  </Route>

                  <Route element={<ProtectedRoute requiredPermission={PERMISSIONS.BEDS_READ} />}>
                    <Route path="/beds" element={<BedsPage />} />
                  </Route>

                  <Route element={<ProtectedRoute requiredPermission={PERMISSIONS.BILLS_READ} />}>
                    <Route path="/billing" element={<BillingPage />} />
                    <Route path="/billing/:id" element={<BillDetailsPage />} />
                  </Route>

                  <Route element={<ProtectedRoute requiredPermission={PERMISSIONS.PAYMENTS_READ} />}>
                    <Route path="/payments" element={<PaymentsPage />} />
                  </Route>

                  <Route
                    element={<ProtectedRoute requiredPermission={PERMISSIONS.DISCHARGES_READ} />}
                  >
                    <Route path="/discharge" element={<DischargePage />} />
                  </Route>

                  <Route element={<ProtectedRoute requiredPermission={PERMISSIONS.LAB_READ} />}>
                    <Route path="/lab" element={<LabPage />} />
                  </Route>

                  <Route element={<ProtectedRoute requiredPermission={PERMISSIONS.REPORTS_READ} />}>
                    <Route path="/reports" element={<ReportsPage />} />
                  </Route>

                  <Route element={<ProtectedRoute requiredPermission={PERMISSIONS.USERS_MANAGE} />}>
                    <Route path="/users" element={<UsersPage />} />
                  </Route>

                  <Route path="/settings" element={<SettingsPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </BrowserRouter>
          <Toaster richColors position="top-right" closeButton />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
