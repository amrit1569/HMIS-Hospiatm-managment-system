import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { SearchBar } from '@/components/common/SearchBar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DoctorForm } from '@/components/forms/DoctorForm';
import { ColumnDef, DataTable } from '@/components/tables/DataTable';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { doctorsApi } from '@/services/himsApi';
import { Doctor, Patient } from '@/types/hims';
import { formatINR } from '@/utils/format';

export function DoctorsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [viewingDoctor, setViewingDoctor] = useState<Doctor | null>(null);

  const canManage = hasPermission(PERMISSIONS.DOCTORS_MANAGE);

  const doctorsQuery = useQuery({
    queryKey: ['doctors', { search, departmentFilter, activeFilter }],
    queryFn: () =>
      doctorsApi.list({
        search: search || undefined,
        department: departmentFilter || undefined,
        active: activeFilter || undefined,
        limit: 50,
      }),
  });

  const doctorAppointmentsQuery = useQuery({
    queryKey: ['doctor-appointments', viewingDoctor?._id],
    queryFn: () => doctorsApi.appointments(viewingDoctor!._id, { limit: 25 }),
    enabled: Boolean(viewingDoctor?._id),
  });

  const createMutation = useMutation({
    mutationFn: doctorsApi.create,
    onSuccess: () => {
      toast.success('Doctor profile added');
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
      setFormOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      doctorsApi.update(id, payload),
    onSuccess: () => {
      toast.success('Doctor profile updated');
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
      setFormOpen(false);
      setEditingDoctor(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const columns: ColumnDef<Doctor>[] = [
    {
      key: 'name',
      header: 'Doctor',
      render: (d) => (
        <div>
          <p className="font-semibold">{d.name}</p>
          <p className="text-xs text-muted-foreground">{d.qualification}</p>
        </div>
      ),
    },
    {
      key: 'dept',
      header: 'Department & Speciality',
      render: (d) => (
        <div>
          <p className="text-sm font-medium">{d.department}</p>
          <p className="text-xs text-muted-foreground">{d.speciality}</p>
        </div>
      ),
    },
    {
      key: 'availability',
      header: 'Schedule',
      render: (d) => (
        <div className="text-xs">
          <p>{d.availability?.days?.join(', ')}</p>
          <p className="text-muted-foreground tabular-nums">
            {d.availability?.startTime} – {d.availability?.endTime}
          </p>
        </div>
      ),
    },
    {
      key: 'fee',
      header: 'Consultation Fee',
      render: (d) => <span className="font-semibold tabular-nums">{formatINR(d.consultationFee)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (d) => <StatusBadge status={d.active ? 'Active' : 'Inactive'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (d) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setViewingDoctor(d)}>
            <Calendar data-icon="inline-start" />
            Schedule
          </Button>
          {canManage && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${d.name}`}
              onClick={() => {
                setEditingDoctor(d);
                setFormOpen(true);
              }}
            >
              <Pencil className="size-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center flex-1">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search doctor, department, speciality..."
          />
          <FilterDropdown
            value={departmentFilter}
            onChange={setDepartmentFilter}
            allLabel="All Departments"
            options={Array.from(
              new Set([
                'Cardiology',
                'General Medicine',
                'Orthopedics',
                'Pediatrics',
                'Neurology',
                'Surgery',
                ...(doctorsQuery.data?.data ?? []).map((d) => d.department),
              ])
            )
              .sort()
              .map((dept) => ({ label: dept, value: dept }))}
          />
          <FilterDropdown
            value={activeFilter}
            onChange={setActiveFilter}
            allLabel="All Statuses"
            options={[
              { label: 'Active', value: 'true' },
              { label: 'Inactive', value: 'false' },
            ]}
          />
        </div>

        {canManage && (
          <Button
            onClick={() => {
              setEditingDoctor(null);
              setFormOpen(true);
            }}
          >
            <Plus data-icon="inline-start" />
            Add Doctor
          </Button>
        )}
      </div>

      <DataTable
        data={doctorsQuery.data?.data ?? []}
        columns={columns}
        keyExtractor={(d) => d._id}
        isLoading={doctorsQuery.isLoading}
        error={doctorsQuery.isError ? getApiErrorMessage(doctorsQuery.error) : null}
        onRetry={() => doctorsQuery.refetch()}
        emptyTitle="No doctors found"
        emptyDescription="Add physicians and configure their consultation fees and shift hours."
      />

      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingDoctor(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingDoctor ? `Edit ${editingDoctor.name}` : 'Add Doctor'}</DialogTitle>
            <DialogDescription>
              Configure clinical speciality, consultation fee, and OPD schedule.
            </DialogDescription>
          </DialogHeader>
          <DoctorForm
            initialData={editingDoctor}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            onCancel={() => setFormOpen(false)}
            onSubmit={async (payload) => {
              if (editingDoctor) {
                await updateMutation.mutateAsync({ id: editingDoctor._id, payload });
              } else {
                await createMutation.mutateAsync(payload);
              }
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(viewingDoctor)} onOpenChange={(o) => !o && setViewingDoctor(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewingDoctor?.name} — Assigned Appointments</DialogTitle>
            <DialogDescription>
              {viewingDoctor?.department} • {viewingDoctor?.speciality} • Fee:{' '}
              {formatINR(viewingDoctor?.consultationFee)}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2.5 mt-2">
            {doctorAppointmentsQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading appointments...</p>
            ) : (doctorAppointmentsQuery.data?.data.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                No appointments scheduled for this doctor yet.
              </p>
            ) : (
              doctorAppointmentsQuery.data!.data.map((apt) => {
                const pat = apt.patientId as Patient;
                return (
                  <div
                    key={apt._id}
                    className="flex items-center justify-between rounded-lg border p-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold">
                        {apt.appointmentDateKey} at {apt.timeSlot} — {pat?.fullName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {pat?.uhid} • {apt.reason}
                      </p>
                    </div>
                    <StatusBadge status={apt.status} />
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
