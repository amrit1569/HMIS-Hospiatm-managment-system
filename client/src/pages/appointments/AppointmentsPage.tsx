import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, Check, Stethoscope, UserCheck, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { SearchBar } from '@/components/common/SearchBar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { AppointmentForm } from '@/components/forms/AppointmentForm';
import { ColumnDef, DataTable } from '@/components/tables/DataTable';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { appointmentsApi, doctorsApi, patientsApi } from '@/services/himsApi';
import { Appointment, Doctor, Patient } from '@/types/hims';

export function AppointmentsPage() {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [page, setPage] = useState(1);
  const [bookOpen, setBookOpen] = useState(Boolean(searchParams.get('patientId')));
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);

  const canCreate = hasPermission(PERMISSIONS.APPOINTMENTS_CREATE);
  const canUpdate = hasPermission(PERMISSIONS.APPOINTMENTS_UPDATE);
  const canConsult = hasPermission(PERMISSIONS.CONSULTATIONS_WRITE);

  useEffect(() => {
    if (searchParams.get('patientId')) {
      setBookOpen(true);
    }
  }, [searchParams]);

  const appointmentsQuery = useQuery({
    queryKey: ['appointments', { search, statusFilter, dateFilter, doctorFilter, page }],
    queryFn: () =>
      appointmentsApi.list({
        search: search || undefined,
        status: statusFilter || undefined,
        date: dateFilter || undefined,
        doctorId: doctorFilter || undefined,
        page,
        limit: 15,
      }),
  });

  const patientsQuery = useQuery({
    queryKey: ['patients', 'dropdown'],
    queryFn: () => patientsApi.list({ limit: 100 }),
  });

  const doctorsQuery = useQuery({
    queryKey: ['doctors', 'dropdown'],
    queryFn: () => doctorsApi.list({ limit: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: appointmentsApi.create,
    onSuccess: (apt) => {
      toast.success(`Appointment ${apt.appointmentNumber} booked`);
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setBookOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      appointmentsApi.updateStatus(id, status),
    onSuccess: () => {
      toast.success('Appointment status updated');
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.cancel(id, 'Cancelled from appointment desk'),
    onSuccess: () => {
      toast.success('Appointment cancelled & slot released');
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setCancelTarget(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const columns: ColumnDef<Appointment>[] = [
    {
      key: 'number',
      header: 'Appt #',
      render: (a) => <span className="font-mono text-xs font-semibold">{a.appointmentNumber}</span>,
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (a) => {
        const p = a.patientId as Patient;
        return (
          <div>
            <p className="font-semibold text-sm">{p?.fullName}</p>
            <p className="font-mono text-xs text-muted-foreground">{p?.uhid}</p>
          </div>
        );
      },
    },
    {
      key: 'doctor',
      header: 'Doctor & Dept',
      render: (a) => {
        const d = a.doctorId as Doctor;
        return (
          <div>
            <p className="text-sm font-medium">{d?.name}</p>
            <p className="text-xs text-muted-foreground">{a.department}</p>
          </div>
        );
      },
    },
    {
      key: 'slot',
      header: 'Date & Slot',
      render: (a) => (
        <div className="text-xs tabular-nums">
          <p className="font-semibold">{a.appointmentDateKey}</p>
          <p className="text-muted-foreground">{a.timeSlot}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (a) => (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {canUpdate && a.status === 'Booked' && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => statusMutation.mutate({ id: a._id, status: 'Confirmed' })}
            >
              <Check data-icon="inline-start" />
              Confirm
            </Button>
          )}
          {canUpdate && (a.status === 'Booked' || a.status === 'Confirmed') && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => statusMutation.mutate({ id: a._id, status: 'Checked-in' })}
            >
              <UserCheck data-icon="inline-start" />
              Check-in
            </Button>
          )}
          {canConsult && a.status !== 'Cancelled' && (
            <Button
              size="xs"
              onClick={() => navigate(`/consultations?appointmentId=${a._id}`)}
            >
              <Stethoscope data-icon="inline-start" />
              {a.status === 'Completed' ? 'View Rx' : 'Consult'}
            </Button>
          )}
          {canUpdate && a.status !== 'Completed' && a.status !== 'Cancelled' && (
            <Button
              variant="ghost"
              size="icon-xs"
              className="text-destructive hover:text-destructive"
              aria-label={`Cancel ${a.appointmentNumber}`}
              onClick={() => setCancelTarget(a)}
            >
              <XCircle className="size-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <SearchBar
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search patient, UHID, or Appt #..."
            className="w-full sm:w-60"
          />
          <Input
            type="date"
            aria-label="Filter by date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-40 bg-card"
          />
          <FilterDropdown
            value={doctorFilter}
            onChange={(v) => {
              setDoctorFilter(v);
              setPage(1);
            }}
            allLabel="All Doctors"
            className="w-full sm:w-44"
            options={(doctorsQuery.data?.data ?? []).map((d) => ({
              label: d.name,
              value: d._id,
            }))}
          />
          <FilterDropdown
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            allLabel="All Statuses"
            className="w-full sm:w-40"
            options={['Booked', 'Confirmed', 'Checked-in', 'Completed', 'Cancelled'].map((s) => ({
              label: s,
              value: s,
            }))}
          />
        </div>

        {canCreate && (
          <Button className="shrink-0 self-start xl:self-auto" onClick={() => setBookOpen(true)}>
            <CalendarPlus data-icon="inline-start" />
            Book Appointment
          </Button>
        )}
      </div>

      <DataTable
        data={appointmentsQuery.data?.data ?? []}
        columns={columns}
        keyExtractor={(a) => a._id}
        isLoading={appointmentsQuery.isLoading}
        error={appointmentsQuery.isError ? getApiErrorMessage(appointmentsQuery.error) : null}
        onRetry={() => appointmentsQuery.refetch()}
        meta={appointmentsQuery.data?.meta}
        onPageChange={setPage}
        emptyTitle="No appointments found"
        emptyDescription="Book an appointment for a registered patient. Duplicate active bookings for the same doctor and time slot are blocked automatically."
      />

      <Dialog open={bookOpen} onOpenChange={setBookOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Book OPD Appointment</DialogTitle>
            <DialogDescription>
              Schedule a consultation slot. Double-booking the same doctor and slot is prevented.
            </DialogDescription>
          </DialogHeader>
          <AppointmentForm
            patients={patientsQuery.data?.data ?? []}
            doctors={doctorsQuery.data?.data ?? []}
            defaultPatientId={searchParams.get('patientId') ?? ''}
            isSubmitting={createMutation.isPending}
            onCancel={() => setBookOpen(false)}
            onSubmit={async (payload) => {
              await createMutation.mutateAsync(payload);
            }}
          />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Cancel Appointment?"
        description={`Cancel ${cancelTarget?.appointmentNumber} on ${cancelTarget?.appointmentDateKey} at ${cancelTarget?.timeSlot}? This releases the doctor's time slot for other patients.`}
        confirmLabel="Cancel Appointment"
        variant="destructive"
        isPending={cancelMutation.isPending}
        onConfirm={() => {
          if (cancelTarget) cancelMutation.mutate(cancelTarget._id);
        }}
      />
    </div>
  );
}
