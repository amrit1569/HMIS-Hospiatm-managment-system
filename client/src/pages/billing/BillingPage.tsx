import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Plus, ReceiptText } from 'lucide-react';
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
import { BillingForm } from '@/components/forms/BillingForm';
import { ColumnDef, DataTable } from '@/components/tables/DataTable';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { admissionsApi, billsApi } from '@/services/himsApi';
import { Admission, Bill, Patient } from '@/types/hims';
import { formatDate, formatINR } from '@/utils/format';

export function BillingPage() {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  const canWrite = hasPermission(PERMISSIONS.BILLS_WRITE);

  const billsQuery = useQuery({
    queryKey: ['bills', { search, statusFilter, page }],
    queryFn: () =>
      billsApi.list({
        search: search || undefined,
        paymentStatus: statusFilter || undefined,
        page,
        limit: 15,
      }),
  });

  const admParam = searchParams.get('admissionId') ?? '';

  const allBillsQuery = useQuery({
    queryKey: ['bills', 'all-for-admission-map'],
    queryFn: () => billsApi.list({ limit: 100 }),
  });

  const admBillLookupQuery = useQuery({
    queryKey: ['bills', 'by-admission', admParam],
    queryFn: () => billsApi.list({ admissionId: admParam, limit: 1 }),
    enabled: Boolean(admParam),
  });

  const admissionsQuery = useQuery({
    queryKey: ['admissions', 'for-billing'],
    queryFn: () => admissionsApi.list({ status: 'Admitted', limit: 100 }),
  });

  useEffect(() => {
    if (admParam && admBillLookupQuery.data?.data) {
      const existingBill = admBillLookupQuery.data.data[0];
      if (existingBill) {
        navigate(`/billing/${existingBill._id}`, { replace: true });
      } else if (canWrite) {
        setCreateOpen(true);
      }
    }
  }, [admParam, admBillLookupQuery.data, canWrite, navigate]);

  const createMutation = useMutation({
    mutationFn: billsApi.create,
    onSuccess: (res) => {
      toast.success(`Bill ${res.bill.billNumber} generated`);
      queryClient.invalidateQueries({ queryKey: ['bills'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setCreateOpen(false);
      navigate(`/billing/${res.bill._id}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const existingAdmissionIds = new Set(
    (allBillsQuery.data?.data ?? []).map((b) =>
      typeof b.admissionId === 'object' ? (b.admissionId as Admission)._id : b.admissionId
    )
  );

  const columns: ColumnDef<Bill>[] = [
    {
      key: 'billNumber',
      header: 'Bill #',
      render: (b) => (
        <div>
          <span className="font-mono text-xs font-semibold">{b.billNumber}</span>
          <p className="text-[11px] text-muted-foreground">{formatDate(b.createdAt)}</p>
        </div>
      ),
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (b) => {
        const p = b.patientId as Patient;
        return (
          <div>
            <p className="font-semibold text-sm">{p?.fullName}</p>
            <p className="font-mono text-xs text-muted-foreground">{p?.uhid}</p>
          </div>
        );
      },
    },
    {
      key: 'grandTotal',
      header: 'Grand Total',
      render: (b) => <span className="font-semibold tabular-nums">{formatINR(b.grandTotal)}</span>,
    },
    {
      key: 'totalPaid',
      header: 'Paid',
      render: (b) => (
        <span className="text-emerald-700 font-medium tabular-nums">{formatINR(b.totalPaid)}</span>
      ),
    },
    {
      key: 'outstanding',
      header: 'Balance Due',
      render: (b) => (
        <span
          className={`font-bold tabular-nums ${
            b.outstandingBalance > 0 ? 'text-rose-700' : 'text-emerald-700'
          }`}
        >
          {formatINR(b.outstandingBalance)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (b) => <StatusBadge status={b.paymentStatus} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (b) => (
        <Button
          variant="outline"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/billing/${b._id}`);
          }}
        >
          <Eye data-icon="inline-start" />
          Manage Bill
        </Button>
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
            placeholder="Search Bill #, patient name, UHID..."
          />
          <FilterDropdown
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            allLabel="All Payment Statuses"
            options={['Unpaid', 'Partially Paid', 'Paid'].map((s) => ({ label: s, value: s }))}
          />
        </div>

        {canWrite && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus data-icon="inline-start" />
            Generate Bill
          </Button>
        )}
      </div>

      <DataTable
        data={billsQuery.data?.data ?? []}
        columns={columns}
        keyExtractor={(b) => b._id}
        isLoading={billsQuery.isLoading}
        error={billsQuery.isError ? getApiErrorMessage(billsQuery.error) : null}
        onRetry={() => billsQuery.refetch()}
        meta={billsQuery.data?.meta}
        onPageChange={setPage}
        onRowClick={(b) => navigate(`/billing/${b._id}`)}
        emptyTitle="No bills generated yet"
        emptyDescription="Generate an itemized bill for an admitted inpatient."
        emptyAction={
          canWrite ? (
            <Button onClick={() => setCreateOpen(true)}>
              <ReceiptText data-icon="inline-start" />
              Generate Bill
            </Button>
          ) : undefined
        }
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Generate IPD Bill</DialogTitle>
            <DialogDescription>
              Create an itemized bill for an admission. All totals are calculated strictly on the
              server.
            </DialogDescription>
          </DialogHeader>
          <BillingForm
            admissions={admissionsQuery.data?.data ?? []}
            existingAdmissionIds={existingAdmissionIds}
            defaultAdmissionId={searchParams.get('admissionId') ?? ''}
            isSubmitting={createMutation.isPending}
            onCancel={() => setCreateOpen(false)}
            onSubmit={async (payload) => {
              await createMutation.mutateAsync(payload);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
