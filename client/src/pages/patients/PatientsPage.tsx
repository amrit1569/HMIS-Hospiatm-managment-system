import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
import { PatientForm } from '@/components/forms/PatientForm';
import { ColumnDef, DataTable } from '@/components/tables/DataTable';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { patientsApi } from '@/services/himsApi';
import { Patient } from '@/types/hims';
import { formatDate } from '@/utils/format';

export function PatientsPage() {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [gender, setGender] = useState('');
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);

  const canCreate = hasPermission(PERMISSIONS.PATIENTS_CREATE);
  const canUpdate = hasPermission(PERMISSIONS.PATIENTS_UPDATE);

  const patientsQuery = useQuery({
    queryKey: ['patients', { search, gender, page }],
    queryFn: () => patientsApi.list({ search, gender: gender || undefined, page, limit: 15 }),
  });

  const createMutation = useMutation({
    mutationFn: patientsApi.create,
    onSuccess: (patient) => {
      toast.success(`Patient registered with UHID ${patient.uhid}`);
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setDialogOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      patientsApi.update(id, payload),
    onSuccess: () => {
      toast.success('Patient details updated');
      queryClient.invalidateQueries({ queryKey: ['patients'] });
      setDialogOpen(false);
      setEditingPatient(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const columns: ColumnDef<Patient>[] = [
    {
      key: 'uhid',
      header: 'UHID',
      render: (p) => (
        <span className="font-mono text-xs font-semibold text-primary bg-secondary px-2 py-1 rounded">
          {p.uhid}
        </span>
      ),
    },
    {
      key: 'fullName',
      header: 'Patient Name',
      render: (p) => (
        <div>
          <p className="font-semibold text-foreground">{p.fullName}</p>
          <p className="text-xs text-muted-foreground">
            {p.age} yrs • {p.gender} {p.bloodGroup ? `• ${p.bloodGroup}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (p) => <span className="tabular-nums text-sm">{p.phone}</span>,
    },
    {
      key: 'emergency',
      header: 'Emergency Contact',
      render: (p) => (
        <div className="text-xs">
          <p className="font-medium">{p.emergencyContact?.name}</p>
          <p className="text-muted-foreground">
            {p.emergencyContact?.relation} • {p.emergencyContact?.phone}
          </p>
        </div>
      ),
    },
    {
      key: 'createdAt',
      header: 'Registered',
      render: (p) => <span className="text-xs text-muted-foreground">{formatDate(p.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (p) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button variant="outline" size="sm" onClick={() => navigate(`/patients/${p._id}`)}>
            <Eye data-icon="inline-start" />
            Profile
          </Button>
          {canUpdate && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${p.fullName}`}
              onClick={() => {
                setEditingPatient(p);
                setDialogOpen(true);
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
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search by UHID, name, or phone..."
          />
          <FilterDropdown
            value={gender}
            onChange={(val) => {
              setGender(val);
              setPage(1);
            }}
            placeholder="Gender"
            allLabel="All Genders"
            options={[
              { label: 'Male', value: 'Male' },
              { label: 'Female', value: 'Female' },
              { label: 'Other', value: 'Other' },
            ]}
          />
        </div>

        {canCreate && (
          <Button
            onClick={() => {
              setEditingPatient(null);
              setDialogOpen(true);
            }}
          >
            <Plus data-icon="inline-start" />
            Register Patient
          </Button>
        )}
      </div>

      <DataTable
        data={patientsQuery.data?.data ?? []}
        columns={columns}
        keyExtractor={(p) => p._id}
        isLoading={patientsQuery.isLoading}
        error={patientsQuery.isError ? getApiErrorMessage(patientsQuery.error) : null}
        onRetry={() => patientsQuery.refetch()}
        meta={patientsQuery.data?.meta}
        onPageChange={setPage}
        onRowClick={(p) => navigate(`/patients/${p._id}`)}
        emptyTitle="No patients matched"
        emptyDescription="Register a new patient to generate a unique HIMS UHID automatically."
      />

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingPatient(null);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingPatient ? `Edit Patient — ${editingPatient.uhid}` : 'Register New Patient'}
            </DialogTitle>
            <DialogDescription>
              {editingPatient
                ? 'Update patient demographic and emergency contact details.'
                : 'A unique hospital UHID (e.g. HIMS-2026-000001) will be generated automatically.'}
            </DialogDescription>
          </DialogHeader>
          <PatientForm
            initialData={editingPatient}
            isSubmitting={createMutation.isPending || updateMutation.isPending}
            onCancel={() => setDialogOpen(false)}
            onSubmit={async (payload) => {
              if (editingPatient) {
                await updateMutation.mutateAsync({ id: editingPatient._id, payload });
              } else {
                await createMutation.mutateAsync(payload);
              }
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
