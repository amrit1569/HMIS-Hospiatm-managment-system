import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Plus } from 'lucide-react';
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
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { SearchBar } from '@/components/common/SearchBar';
import { PaymentForm } from '@/components/forms/PaymentForm';
import { ColumnDef, DataTable } from '@/components/tables/DataTable';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { billsApi, paymentsApi } from '@/services/himsApi';
import { Bill, Patient, Payment } from '@/types/hims';
import { formatDateTime, formatINR } from '@/utils/format';

export function PaymentsPage() {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedBillId, setSelectedBillId] = useState('');

  const canPay = hasPermission(PERMISSIONS.PAYMENTS_CREATE);

  const paymentsQuery = useQuery({
    queryKey: ['payments', { search, modeFilter, page }],
    queryFn: () =>
      paymentsApi.list({
        search: search || undefined,
        mode: modeFilter || undefined,
        page,
        limit: 15,
      }),
  });

  const openBillsQuery = useQuery({
    queryKey: ['bills', 'open-for-payment'],
    queryFn: () => billsApi.list({ limit: 100 }),
    enabled: dialogOpen,
  });

  const payMutation = useMutation({
    mutationFn: paymentsApi.create,
    onSuccess: (res) => {
      toast.success(`Payment ${res.payment.reference} recorded`);
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['bills'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setDialogOpen(false);
      setSelectedBillId('');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const unpaidBills = (openBillsQuery.data?.data ?? []).filter((b) => b.outstandingBalance > 0);
  const chosenBill = unpaidBills.find((b) => b._id === selectedBillId) ?? null;

  const columns: ColumnDef<Payment>[] = [
    {
      key: 'ref',
      header: 'Reference',
      render: (p) => <span className="font-mono text-xs font-semibold">{p.reference}</span>,
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (p) => {
        const pat = p.patientId as Patient;
        return (
          <div>
            <p className="font-semibold text-sm">{pat?.fullName}</p>
            <p className="font-mono text-xs text-muted-foreground">{pat?.uhid}</p>
          </div>
        );
      },
    },
    {
      key: 'bill',
      header: 'Bill #',
      render: (p) => {
        const bill = p.billId as Bill;
        return (
          <button
            type="button"
            onClick={() => bill?._id && navigate(`/billing/${bill._id}`)}
            className="font-mono text-xs text-primary underline hover:text-teal-700"
          >
            {bill?.billNumber}
          </button>
        );
      },
    },
    {
      key: 'mode',
      header: 'Mode',
      render: (p) => <span className="text-sm font-medium">{p.mode}</span>,
    },
    {
      key: 'paidAt',
      header: 'Paid At',
      render: (p) => (
        <span className="text-xs text-muted-foreground">{formatDateTime(p.paidAt)}</span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      className: 'text-right',
      render: (p) => (
        <span className="font-bold text-emerald-700 tabular-nums">{formatINR(p.amount)}</span>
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
            placeholder="Search payment reference..."
          />
          <FilterDropdown
            value={modeFilter}
            onChange={(v) => {
              setModeFilter(v);
              setPage(1);
            }}
            allLabel="All Payment Modes"
            options={['Cash', 'UPI', 'Card', 'Bank Transfer'].map((m) => ({ label: m, value: m }))}
          />
        </div>

        {canPay && (
          <Button onClick={() => setDialogOpen(true)}>
            <Plus data-icon="inline-start" />
            Record Payment
          </Button>
        )}
      </div>

      <DataTable
        data={paymentsQuery.data?.data ?? []}
        columns={columns}
        keyExtractor={(p) => p._id}
        isLoading={paymentsQuery.isLoading}
        error={paymentsQuery.isError ? getApiErrorMessage(paymentsQuery.error) : null}
        onRetry={() => paymentsQuery.refetch()}
        meta={paymentsQuery.data?.meta}
        onPageChange={setPage}
        emptyTitle="No payment transactions yet"
        emptyDescription="Recorded cash, UPI, card, and bank transfer receipts appear here."
        emptyAction={
          canPay ? (
            <Button onClick={() => setDialogOpen(true)}>
              <CreditCard data-icon="inline-start" />
              Record Payment
            </Button>
          ) : undefined
        }
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
            <DialogDescription>Select an open bill to apply a payment.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label>Open Bill *</Label>
              <Select value={selectedBillId} onValueChange={setSelectedBillId}>
                <SelectTrigger className="w-full">
                  <SelectValue
                    placeholder={
                      unpaidBills.length > 0
                        ? 'Select bill with outstanding dues'
                        : 'All bills are fully settled'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {unpaidBills.map((b) => {
                      const pat = b.patientId as Patient;
                      return (
                        <SelectItem key={b._id} value={b._id}>
                          {b.billNumber} — {pat?.fullName} (Due: {formatINR(b.outstandingBalance)})
                        </SelectItem>
                      );
                    })}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            {chosenBill && (
              <PaymentForm
                key={chosenBill._id}
                bill={chosenBill}
                isSubmitting={payMutation.isPending}
                onCancel={() => setDialogOpen(false)}
                onSubmit={async (payload) => {
                  await payMutation.mutateAsync(payload);
                }}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
