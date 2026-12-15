import { useQuery } from '@tanstack/react-query';
import {
  BedDouble,
  CalendarClock,
  CheckCircle2,
  Hospital,
  IndianRupee,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingState } from '@/components/common/LoadingState';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { getApiErrorMessage } from '@/services/api';
import { dashboardApi } from '@/services/himsApi';
import { Admission, Appointment, Bed, Discharge, Doctor, Patient, Payment, Ward } from '@/types/hims';
import { formatDateTime, formatINR } from '@/utils/format';

const APPOINTMENT_CHART_COLORS: Record<string, string> = {
  Booked: '#0284c7',
  Confirmed: '#4f46e5',
  'Checked-in': '#0d9488',
  Completed: '#10b981',
  Cancelled: '#e11d48',
};

export function DashboardPage() {
  const navigate = useNavigate();

  const statsQuery = useQuery({
    queryKey: ['dashboard', 'stats'],
    queryFn: dashboardApi.stats,
  });

  const appointmentsQuery = useQuery({
    queryKey: ['dashboard', 'appointments'],
    queryFn: dashboardApi.appointments,
  });

  const activitiesQuery = useQuery({
    queryKey: ['dashboard', 'recent-activities'],
    queryFn: dashboardApi.recentActivities,
  });

  if (statsQuery.isLoading) {
    return <LoadingState cards={8} rows={6} />;
  }

  if (statsQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(statsQuery.error)}
        onRetry={() => statsQuery.refetch()}
      />
    );
  }

  const stats = statsQuery.data!;
  const s = stats.summary;

  return (
    <div className="flex flex-col gap-6">
      {/* 8 Summary Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Patients"
          value={s.totalPatients}
          subtitle="Registered with unique UHID"
          icon={Users}
          tone="navy"
          onClick={() => navigate('/patients')}
        />
        <StatCard
          title="Today's Appointments"
          value={s.todayAppointments}
          subtitle="Scheduled OPD visits today"
          icon={CalendarClock}
          tone="teal"
          onClick={() => navigate('/appointments')}
        />
        <StatCard
          title="Total Doctors"
          value={s.totalDoctors}
          subtitle={`${s.activeDoctors} active clinical specialists`}
          icon={Stethoscope}
          tone="sky"
          onClick={() => navigate('/doctors')}
        />
        <StatCard
          title="Occupied Beds"
          value={s.occupiedBeds}
          subtitle={`${s.occupancyRatePercent}% occupancy of ${s.totalBeds} beds`}
          icon={BedDouble}
          tone="rose"
          onClick={() => navigate('/beds')}
        />
        <StatCard
          title="Available Beds"
          value={s.availableBeds}
          subtitle={`${s.cleaningBeds} cleaning • ${s.maintenanceBeds} maintenance`}
          icon={CheckCircle2}
          tone="emerald"
          onClick={() => navigate('/beds')}
        />
        <StatCard
          title="Active Admissions"
          value={s.activeAdmissions}
          subtitle="Current IPD inpatients"
          icon={Hospital}
          tone="navy"
          onClick={() => navigate('/admissions')}
        />
        <StatCard
          title="Pending Dues"
          value={formatINR(s.pendingDues)}
          subtitle={`${s.unpaidBillCount} open bills • ${formatINR(s.totalRevenueCollected)} collected`}
          icon={IndianRupee}
          tone="amber"
          onClick={() => navigate('/billing')}
        />
        <StatCard
          title="Today's Discharges"
          value={s.todayDischarges}
          subtitle="Completed discharges today"
          icon={UserCheck}
          tone="teal"
          onClick={() => navigate('/discharge')}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Ward Bed Occupancy Overview</CardTitle>
            <CardDescription>Real-time bed availability across hospital wards</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {stats.charts.bedOccupancyByWard.length === 0 ? (
              <p className="text-sm text-muted-foreground">No wards configured yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.charts.bedOccupancyByWard}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="ward" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="available" name="Available" stackId="a" fill="#10b981" />
                  <Bar dataKey="occupied" name="Occupied" stackId="a" fill="#e11d48" />
                  <Bar dataKey="cleaning" name="Cleaning" stackId="a" fill="#f59e0b" />
                  <Bar dataKey="maintenance" name="Maintenance" stackId="a" fill="#64748b" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Appointment Status Breakdown</CardTitle>
            <CardDescription>Distribution across all OPD visits</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {stats.charts.appointmentStatus.length === 0 ? (
              <p className="text-sm text-muted-foreground">No appointments recorded yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.charts.appointmentStatus}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="45%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {stats.charts.appointmentStatus.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={APPOINTMENT_CHART_COLORS[entry.status] ?? '#0f2942'}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Appointments Overview & Recent Activities */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Today & Upcoming Appointments</CardTitle>
              <CardDescription>OPD schedule queue</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate('/appointments')}>
              View All
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {appointmentsQuery.isLoading ? (
              <LoadingState rows={3} />
            ) : (appointmentsQuery.data?.upcomingAppointments.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground py-4">No upcoming appointments.</p>
            ) : (
              appointmentsQuery.data!.upcomingAppointments.slice(0, 6).map((apt: Appointment) => {
                const pat = apt.patientId as Patient;
                const doc = apt.doctorId as Doctor;
                return (
                  <div
                    key={apt._id}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3 hover:bg-muted/30 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {pat?.fullName} <span className="font-mono text-xs text-muted-foreground">({pat?.uhid})</span>
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {apt.appointmentDateKey} at {apt.timeSlot} • {doc?.name} ({apt.department})
                      </p>
                    </div>
                    <StatusBadge status={apt.status} />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Recent Admissions & Billing Activity</CardTitle>
              <CardDescription>Live updates across IPD & collections</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate('/admissions')}>
              Admissions
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {activitiesQuery.isLoading ? (
              <LoadingState rows={3} />
            ) : (
              <>
                {activitiesQuery.data?.recentAdmissions.slice(0, 3).map((adm: Admission) => {
                  const pat = adm.patientId as Patient;
                  const bed = adm.bedId as Bed;
                  const ward = bed?.wardId as Ward;
                  return (
                    <div
                      key={adm._id}
                      onClick={() => navigate(`/admissions/${adm._id}`)}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3 hover:bg-muted/30"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">
                          Admitted: {pat?.fullName} ({adm.admissionNumber})
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {ward?.name} • Bed {bed?.bedNumber} • {formatDateTime(adm.admissionAt)}
                        </p>
                      </div>
                      <StatusBadge status={adm.status} />
                    </div>
                  );
                })}
                {activitiesQuery.data?.recentPayments.slice(0, 2).map((pay: Payment) => {
                  const pat = pay.patientId as Patient;
                  return (
                    <div
                      key={pay._id}
                      className="flex items-center justify-between gap-3 rounded-lg border p-3 bg-emerald-50/30"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">
                          Payment {pay.reference} • {pat?.fullName}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {pay.mode} • {formatDateTime(pay.paidAt)}
                        </p>
                      </div>
                      <span className="text-sm font-bold text-emerald-700 tabular-nums">
                        {formatINR(pay.amount)}
                      </span>
                    </div>
                  );
                })}
                {activitiesQuery.data?.recentDischarges.slice(0, 1).map((dis: Discharge) => {
                  const pat = dis.patientId as Patient;
                  return (
                    <div
                      key={dis._id}
                      className="flex items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">
                          Discharged: {pat?.fullName}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {dis.diagnosis} • {formatDateTime(dis.dischargeAt)}
                        </p>
                      </div>
                      <StatusBadge status={dis.finalStatus} />
                    </div>
                  );
                })}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
