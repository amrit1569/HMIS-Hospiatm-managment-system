import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BedDouble,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Hospital,
  IndianRupee,
  ReceiptText,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/common/LoadingState';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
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

const WARD_STATUS_COLORS = [
  { key: 'available', label: 'Available', color: '#10b981' },
  { key: 'occupied', label: 'Occupied', color: '#f43f5e' },
  { key: 'cleaning', label: 'Cleaning', color: '#f59e0b' },
  { key: 'maintenance', label: 'Maintenance', color: '#64748b' },
] as const;

interface ChartTooltipEntry {
  name?: string;
  value?: number;
  color?: string;
}

function WardChartTooltip({
  active,
  label,
  payload,
}: {
  active?: boolean;
  label?: string;
  payload?: ChartTooltipEntry[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const total = payload.reduce((sum, entry) => sum + (entry.value ?? 0), 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg text-xs min-w-[175px]">
      <div className="flex items-center justify-between gap-3 pb-1.5 mb-1.5 border-b border-slate-100">
        <span className="font-semibold text-slate-900">{label}</span>
        <span className="font-mono text-[11px] font-semibold text-slate-500">{total} beds</span>
      </div>
      <div className="flex flex-col gap-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span
                className="size-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color ?? '#0f2942' }}
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-slate-900">{entry.value ?? 0}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AppointmentPieTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; payload?: { fill?: string } }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  return (
    <div className="rounded-lg border border-slate-200 bg-white/95 backdrop-blur-md px-3 py-2 shadow-md text-xs flex items-center gap-2.5">
      <span
        className="size-2.5 rounded-full shrink-0"
        style={{ backgroundColor: item.payload?.fill ?? '#0f2942' }}
      />
      <span className="font-medium text-slate-700">{item.name}:</span>
      <span className="font-bold tabular-nums text-slate-900">{item.value ?? 0}</span>
    </div>
  );
}

function shortenWardLabel(ward: string): string {
  if (ward.length <= 16) return ward;
  return ward
    .replace('Intensive Care Unit (ICU)', 'ICU Ward')
    .replace('Private Deluxe Suites', 'Private Deluxe')
    .replace('Semi-Private Ward B', 'Semi-Private B')
    .replace('General Ward A', 'General A');
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();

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

  const appointmentDist = stats.charts.appointmentStatus;
  const totalAppointmentCount = appointmentDist.reduce((sum, item) => sum + item.count, 0);
  const todayLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="flex flex-col gap-5">
      {/* Executive Command Strip */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0b1e33] via-[#102b47] to-[#0d434e] px-5 py-5 sm:px-6 text-white shadow-md">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-teal-400/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 -bottom-20 size-44 rounded-full bg-sky-400/10 blur-2xl"
        />

        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-teal-200/95">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 ring-1 ring-white/15">
                <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live Hospital Operations
              </span>
              <span className="text-slate-300">{todayLabel}</span>
            </div>
            <h2 className="mt-2 text-lg sm:text-xl font-bold tracking-tight text-white">
              Welcome back, {user?.name ?? 'Clinical Team'}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-300 max-w-2xl">
              <span className="font-semibold text-white tabular-nums">{s.activeAdmissions}</span> active
              inpatients •{' '}
              <span className="font-semibold text-teal-300 tabular-nums">{s.availableBeds}</span> of{' '}
              <span className="tabular-nums">{s.totalBeds}</span> beds ready ({s.occupancyRatePercent}% occupied) •{' '}
              <span className="font-semibold text-emerald-300 tabular-nums">
                {formatINR(s.totalRevenueCollected)}
              </span>{' '}
              collected
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasPermission(PERMISSIONS.PATIENTS_CREATE) && (
              <Button
                size="sm"
                onClick={() => navigate('/patients')}
                className="bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold shadow-xs"
              >
                <UserPlus className="size-3.5" />
                Register Patient
              </Button>
            )}
            {hasPermission(PERMISSIONS.APPOINTMENTS_CREATE) && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate('/appointments')}
                className="bg-white/12 hover:bg-white/20 text-white border border-white/15"
              >
                <CalendarPlus className="size-3.5" />
                Book OPD
              </Button>
            )}
            {hasPermission(PERMISSIONS.BEDS_READ) && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate('/beds')}
                className="bg-white/10 hover:bg-white/20 text-slate-100 border border-white/15"
              >
                <BedDouble className="size-3.5" />
                Bed Board
              </Button>
            )}
            {hasPermission(PERMISSIONS.BILLS_WRITE) && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate('/billing')}
                className="bg-white/10 hover:bg-white/20 text-slate-100 border border-white/15"
              >
                <ReceiptText className="size-3.5" />
                Billing
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* 8 Compact Telemetry Cards — 4 across on md+ so charts stay visible above the fold */}
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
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
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Ward Bed Occupancy Overview</CardTitle>
              <CardDescription>Real-time bed capacity & status across wards</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-medium text-slate-600">
              {WARD_STATUS_COLORS.map((item) => (
                <span key={item.key} className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </span>
              ))}
            </div>
          </CardHeader>
          <CardContent className="h-[250px] pt-2">
            {stats.charts.bedOccupancyByWard.length === 0 ? (
              <p className="text-sm text-muted-foreground">No wards configured yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.charts.bedOccupancyByWard}
                  margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  barCategoryGap="24%"
                >
                  <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="4 4" />
                  <XAxis
                    dataKey="ward"
                    tickFormatter={shortenWardLabel}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <Tooltip
                    content={<WardChartTooltip />}
                    cursor={{ fill: 'rgba(13, 148, 136, 0.06)', radius: 8 }}
                  />
                  <Bar
                    dataKey="available"
                    name="Available"
                    stackId="a"
                    fill="#10b981"
                    maxBarSize={44}
                    radius={[3, 3, 3, 3]}
                  />
                  <Bar
                    dataKey="occupied"
                    name="Occupied"
                    stackId="a"
                    fill="#f43f5e"
                    maxBarSize={44}
                    radius={[3, 3, 3, 3]}
                  />
                  <Bar
                    dataKey="cleaning"
                    name="Cleaning"
                    stackId="a"
                    fill="#f59e0b"
                    maxBarSize={44}
                    radius={[3, 3, 3, 3]}
                  />
                  <Bar
                    dataKey="maintenance"
                    name="Maintenance"
                    stackId="a"
                    fill="#64748b"
                    maxBarSize={44}
                    radius={[4, 4, 3, 3]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Appointment Status Breakdown</CardTitle>
            <CardDescription>Distribution across all scheduled OPD visits</CardDescription>
          </CardHeader>
          <CardContent>
            {appointmentDist.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                No appointments recorded yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
                <div className="relative h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={appointmentDist}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius={54}
                        outerRadius={78}
                        paddingAngle={4}
                        cornerRadius={5}
                      >
                        {appointmentDist.map((entry) => (
                          <Cell
                            key={entry.status}
                            fill={APPOINTMENT_CHART_COLORS[entry.status] ?? '#0f2942'}
                            stroke="transparent"
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<AppointmentPieTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold text-slate-900 tabular-nums leading-none">
                      {totalAppointmentCount}
                    </span>
                    <span className="mt-1 text-[11px] font-medium text-slate-500">
                      OPD Visits
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {appointmentDist.map((entry) => {
                    const pct =
                      totalAppointmentCount > 0
                        ? Math.round((entry.count / totalAppointmentCount) * 100)
                        : 0;
                    const color = APPOINTMENT_CHART_COLORS[entry.status] ?? '#0f2942';
                    return (
                      <div
                        key={entry.status}
                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-50/90 border border-slate-100 px-3 py-2 text-xs"
                      >
                        <span className="flex items-center gap-2 font-medium text-slate-700 truncate">
                          <span
                            className="size-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: color }}
                          />
                          {entry.status}
                        </span>
                        <span className="flex items-center gap-1.5 tabular-nums shrink-0">
                          <span className="font-bold text-slate-900">{entry.count}</span>
                          <span className="text-[11px] text-slate-400">({pct}%)</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Appointments Overview & Recent Activities */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b">
            <div>
              <CardTitle className="text-base">Today & Upcoming Appointments</CardTitle>
              <CardDescription>Active OPD consultation queue</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate('/appointments')}>
              View All
              <ArrowRight className="size-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 pt-1">
            {appointmentsQuery.isLoading ? (
              <LoadingState rows={3} />
            ) : (appointmentsQuery.data?.upcomingAppointments.length ?? 0) === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 py-7 px-4 text-center">
                <div className="flex size-10 items-center justify-center rounded-full bg-teal-50 text-teal-700 mb-2.5">
                  <CalendarClock className="size-5" />
                </div>
                <p className="text-sm font-semibold text-slate-800">No upcoming OPD appointments</p>
                <p className="text-xs text-slate-500 mt-1 max-w-xs">
                  All scheduled OPD slots are complete or the queue is clear.
                </p>
                {hasPermission(PERMISSIONS.APPOINTMENTS_CREATE) && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3"
                    onClick={() => navigate('/appointments')}
                  >
                    <CalendarPlus className="size-3.5" />
                    Schedule Appointment
                  </Button>
                )}
              </div>
            ) : (
              appointmentsQuery.data!.upcomingAppointments.slice(0, 6).map((apt: Appointment) => {
                const pat = apt.patientId as Patient;
                const doc = apt.doctorId as Doctor;
                return (
                  <div
                    key={apt._id}
                    onClick={() => navigate('/appointments')}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 hover:border-teal-300 hover:bg-teal-50/25 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1.5 text-center border border-slate-200/70">
                        <p className="font-mono text-xs font-bold text-slate-900 leading-none">
                          {apt.timeSlot}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                          {apt.appointmentDateKey}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {pat?.fullName}{' '}
                          <span className="font-mono text-[11px] font-normal text-slate-500">
                            {pat?.uhid}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {doc?.name} • {apt.department}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={apt.status} />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b">
            <div>
              <CardTitle className="text-base">Recent Clinical & Billing Activity</CardTitle>
              <CardDescription>Live stream across IPD, payments & discharges</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate('/admissions')}>
              Admissions
              <ArrowRight className="size-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {activitiesQuery.isLoading ? (
              <div className="p-5">
                <LoadingState rows={3} />
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {activitiesQuery.data?.recentAdmissions.slice(0, 3).map((adm: Admission) => {
                  const pat = adm.patientId as Patient;
                  const bed = adm.bedId as Bed;
                  const ward = bed?.wardId as Ward;
                  return (
                    <div
                      key={adm._id}
                      onClick={() => navigate(`/admissions/${adm._id}`)}
                      className="flex cursor-pointer items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-700 ring-1 ring-sky-200/80">
                          <Hospital className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {pat?.fullName}{' '}
                            <span className="font-mono text-xs font-normal text-slate-500">
                              ({adm.admissionNumber})
                            </span>
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {ward?.name} • Bed {bed?.bedNumber} • {formatDateTime(adm.admissionAt)}
                          </p>
                        </div>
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
                      onClick={() => navigate('/payments')}
                      className="flex cursor-pointer items-center justify-between gap-3 px-5 py-3 hover:bg-emerald-50/40 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80">
                          <IndianRupee className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            Payment {pay.reference} • {pat?.fullName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {pay.mode} • {formatDateTime(pay.paidAt)}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 border border-emerald-200/80 tabular-nums shrink-0">
                        +{formatINR(pay.amount)}
                      </span>
                    </div>
                  );
                })}
                {activitiesQuery.data?.recentDischarges.slice(0, 1).map((dis: Discharge) => {
                  const pat = dis.patientId as Patient;
                  return (
                    <div
                      key={dis._id}
                      onClick={() => navigate('/discharge')}
                      className="flex cursor-pointer items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700 ring-1 ring-teal-200/80">
                          <CheckCircle2 className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            Discharged: {pat?.fullName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {dis.diagnosis} • {formatDateTime(dis.dischargeAt)}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={dis.finalStatus} />
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
