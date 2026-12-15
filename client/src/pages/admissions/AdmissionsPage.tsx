import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, FileCheck2, Hospital, Plus, ReceiptText } from 'lucide-react';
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
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { SearchBar } from '@/components/common/SearchBar';
import { StatusBadge } from '@/components/common/StatusBadge';
import { AdmissionForm } from '@/components/forms/AdmissionForm';
import { ColumnDef, DataTable } from '@/components/tables/DataTable';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { admissionsApi, doctorsApi, patientsApi, wardsBedsApi } from '@/services/himsApi';
import { Admission, Bed, Doctor, Patient, Ward } from '@/types/hims';
import { formatDateTime } from '@/utils/format';

export function AdmissionsPage() {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [admitOpen, setAdmitOpen] = useState(Boolean(searchParams.get('patientId')));

  const canCreate = hasPermission(PERMISSIONS.ADMISSIONS_CREATE);
  const canBill = hasPermission(PERMISSIONS.BILLS_WRITE);
  const canDischarge = hasPermission(PERMISSIONS.DISCHARGES_CREATE);

  useEffect(() => {
    if (searchParams.get('patientId')) setAdmitOpen(true);
  }, [searchParams]);

  const admissionsQuery = useQuery({
    queryKey: ['admissions', { search, statusFilter, page }],
    queryFn: () =>
      admissionsApi.list({
        search: search || undefined,
        status: statusFilter || undefined,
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

  const bedsQuery = useQuery({
    queryKey: ['beds', 'all'],
    queryFn: () => wardsBedsApi.listBeds({ limit: 200 }),
  });

  const admitMutation = useMutation({
    mutationFn: admissionsApi.create,
    onSuccess: (adm) => {
      toast.success(`Patient admitted (${adm.admissionNumber}) and bed allocated`);
      queryClient.invalidateQueries({ queryKey: ['admissions'] });
      queryClient.invalidateQueries({ queryKey: ['beds'] });
      queryClient.invalidateQueries({ queryKey: ['wards'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setAdmitOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const columns: ColumnDef<Admission>[] = [
    {
      key: 'admNum',
      header: 'Admission #',
      render: (a) => (
        <div>
          <span className="font-mono text-xs font-semibold">{a.admissionNumber}</span>
          <p className="text-[11px] text-muted-foreground">{formatDateTime(a.admissionAt)}</p>
        </div>
      ),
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
      header: 'Attending Doctor',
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
      key: 'bed',
      header: 'Ward & Bed',
      render: (a) => {
        const b = a.bedId as Bed;
        const w = b?.wardId as Ward;
        return (
          <div>
            <span className="font-mono text-xs font-semibold bg-secondary px-2 py-0.5 rounded">
              {b?.bedNumber ?? '—'}
            </span>
            <p className="text-xs text-muted-foreground mt-0.5">{w?.name ?? ''}</p>
          </div>
        );
      },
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
        <div className="flex flex-wrap items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button variant="outline" size="xs" onClick={() => navigate(`/admissions/${a._id}`)}>
            <Eye data-icon="inline-start" />
            Details
          </Button>
          {canBill && a.status === 'Admitted' && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => navigate(`/billing?admissionId=${a._id}`)}
            >
              <ReceiptText data-icon="inline-start" />
              Billing
            </Button>
          )}
          {canDischarge && a.status === 'Admitted' && (
            <Button size="xs" onClick={() => navigate(`/discharge?admissionId=${a._id}`)}>
              <FileCheck2 data-icon="inline-start" />
              Discharge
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
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search Admission #, patient, or UHID..."
          />
          <FilterDropdown
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            allLabel="All Admissions"
            options={[
              { label: 'Admitted', value: 'Admitted' },
              { label: 'Discharged', value: 'Discharged' },
            ]}
          />
        </div>

        {canCreate && (
          <Button onClick={() => setAdmitOpen(true)}>
            <Plus data-icon="inline-start" />
            Admit Patient
          </Button>
        )}
      </div>

      <DataTable
        data={admissionsQuery.data?.data ?? []}
        columns={columns}
        keyExtractor={(a) => a._id}
        isLoading={admissionsQuery.isLoading}
        error={admissionsQuery.isError ? getApiErrorMessage(admissionsQuery.error) : null}
        onRetry={() => admissionsQuery.refetch()}
        meta={admissionsQuery.data?.meta}
        onPageChange={setPage}
        onRowClick={(a) => navigate(`/admissions/${a._id}`)}
        emptyTitle="No IPD admissions found"
        emptyDescription="Admit an inpatient and atomically allocate an available hospital bed."
        emptyAction={
          canCreate ? (
            <Button onClick={() => setAdmitOpen(true)}>
              <Hospital data-icon="inline-start" />
              New Admission
            </Button>
          ) : undefined
        }
      />

      <Dialog open={admitOpen} onOpenChange={setAdmitOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Admit Inpatient & Allocate Bed</DialogTitle>
            <DialogDescription>
              Only Available beds can be allocated. Concurrent double-allocation is strictly blocked.
            </DialogDescription>
          </DialogHeader>
          <AdmissionForm
            patients={patientsQuery.data?.data ?? []}
            doctors={doctorsQuery.data?.data ?? []}
            beds={bedsQuery.data?.data ?? []}
            defaultPatientId={searchParams.get('patientId') ?? ''}
            isSubmitting={admitMutation.isPending}
            onCancel={() => setAdmitOpen(false)}
            onSubmit={async (payload) => {
              await admitMutation.mutateAsync(payload);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
