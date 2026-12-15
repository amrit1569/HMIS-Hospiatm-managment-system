import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CreditCard, FileCheck2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ErrorState, LoadingState } from '@/components/common/LoadingState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { AddBillItemForm } from '@/components/forms/BillingForm';
import { PaymentForm } from '@/components/forms/PaymentForm';
import { PERMISSIONS } from '@/config/permissions';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/services/api';
import { billsApi, paymentsApi } from '@/services/himsApi';
import { Admission, Bed, BillItem, Patient, Ward } from '@/types/hims';
import { formatDateTime, formatINR, paiseToRupees, rupeesToPaise } from '@/utils/format';

export function BillDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();

  const [addItemOpen, setAddItemOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BillItem | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [finOpen, setFinOpen] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [discountRupees, setDiscountRupees] = useState('0');
  const [taxRupees, setTaxRupees] = useState('0');

  const hasBillWritePermission = hasPermission(PERMISSIONS.BILLS_WRITE);
  const canPay = hasPermission(PERMISSIONS.PAYMENTS_CREATE);
  const canDischarge = hasPermission(PERMISSIONS.DISCHARGES_CREATE);

  const billQuery = useQuery({
    queryKey: ['bills', id],
    queryFn: () => billsApi.get(id!),
    enabled: Boolean(id),
  });

  const addItemMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => billsApi.addItem(id!, payload),
    onSuccess: () => {
      toast.success('Charge item added & totals recalculated');
      queryClient.invalidateQueries({ queryKey: ['bills'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setAddItemOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateItemMutation = useMutation({
    mutationFn: ({ itemId, payload }: { itemId: string; payload: Record<string, unknown> }) =>
      billsApi.updateItem(id!, itemId, payload),
    onSuccess: () => {
      toast.success('Charge item updated & totals recalculated');
      queryClient.invalidateQueries({ queryKey: ['bills'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setEditingItem(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteItemMutation = useMutation({
    mutationFn: (itemId: string) => billsApi.deleteItem(id!, itemId),
    onSuccess: () => {
      toast.success('Charge item removed');
      queryClient.invalidateQueries({ queryKey: ['bills'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setDeleteItemId(null);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const finMutation = useMutation({
    mutationFn: () =>
      billsApi.updateFinancials(id!, {
        discount: rupeesToPaise(discountRupees),
        tax: rupeesToPaise(taxRupees),
      }),
    onSuccess: () => {
      toast.success('Discount and tax updated on server');
      queryClient.invalidateQueries({ queryKey: ['bills'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setFinOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const paymentMutation = useMutation({
    mutationFn: paymentsApi.create,
    onSuccess: () => {
      toast.success('Payment recorded successfully');
      queryClient.invalidateQueries({ queryKey: ['bills'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setPayOpen(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (billQuery.isLoading) return <LoadingState rows={6} />;
  if (billQuery.isError) {
    return <ErrorState message={getApiErrorMessage(billQuery.error)} onRetry={() => billQuery.refetch()} />;
  }

  const { bill, payments } = billQuery.data!;
  const patient = bill.patientId as Patient;
  const admission = bill.admissionId as Admission;
  const isDischarged = admission?.status === 'Discharged';
  const canEditBill = hasBillWritePermission && !isDischarged;
  const bed = admission?.bedId as Bed;
  const ward = bed?.wardId as Ward;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate('/billing')}>
          <ArrowLeft data-icon="inline-start" />
          Back to Billing
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {canEditBill && (
            <Button variant="outline" size="sm" onClick={() => setAddItemOpen(true)}>
              <Plus data-icon="inline-start" />
              Add Charge Item
            </Button>
          )}
          {canPay && bill.outstandingBalance > 0 && (
            <Button size="sm" onClick={() => setPayOpen(true)}>
              <CreditCard data-icon="inline-start" />
              Record Payment
            </Button>
          )}
          {canDischarge && admission?.status === 'Admitted' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/discharge?admissionId=${admission._id}`)}
            >
              <FileCheck2 data-icon="inline-start" />
              Proceed to Discharge
            </Button>
          )}
        </div>
      </div>

      {/* Bill Header */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <Badge className="font-mono text-xs">{bill.billNumber}</Badge>
                <CardTitle>{patient?.fullName}</CardTitle>
                <StatusBadge status={bill.paymentStatus} />
              </div>
              <CardDescription className="mt-1">
                UHID: <span className="font-mono">{patient?.uhid}</span> • Admission:{' '}
                <span className="font-mono">{admission?.admissionNumber}</span> ({ward?.name} Bed{' '}
                {bed?.bedNumber})
              </CardDescription>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-muted-foreground">Outstanding Balance</p>
              <p
                className={`text-2xl font-bold tabular-nums ${
                  bill.outstandingBalance > 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {formatINR(bill.outstandingBalance)}
              </p>
            </div>
          </div>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Itemized Charges Table */}
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Itemized Charge Lines</CardTitle>
              <CardDescription>Server-computed totals in integer currency precision</CardDescription>
            </div>
            {isDischarged && (
              <Badge variant="outline" className="text-xs bg-slate-100 text-slate-700">
                Finalized (Discharged)
              </Badge>
            )}
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Unit Price</TableHead>
                  <TableHead className="text-right">Line Total</TableHead>
                  {canEditBill && <TableHead className="w-20 text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {bill.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={canEditBill ? 6 : 5} className="text-center py-8 text-muted-foreground">
                      No charges added yet. Click &quot;Add Charge Item&quot; to begin itemizing.
                    </TableCell>
                  </TableRow>
                ) : (
                  bill.items.map((item) => (
                    <TableRow key={item._id}>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {item.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">{item.description}</TableCell>
                      <TableCell className="text-right tabular-nums">{item.quantity}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatINR(item.unitPrice)}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatINR(item.total)}
                      </TableCell>
                      {canEditBill && (
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Edit ${item.description}`}
                              onClick={() => setEditingItem(item)}
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              className="text-destructive"
                              aria-label="Remove charge item"
                              onClick={() => setDeleteItemId(item._id)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Financial Breakdown */}
        <Card className="lg:col-span-4 h-fit">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <CardTitle className="text-base">Bill Summary</CardTitle>
            {canEditBill && (
              <Button
                variant="outline"
                size="xs"
                onClick={() => {
                  setDiscountRupees(paiseToRupees(bill.discount));
                  setTaxRupees(paiseToRupees(bill.tax));
                  setFinOpen(true);
                }}
              >
                <Pencil data-icon="inline-start" />
                Discount / Tax
              </Button>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-medium tabular-nums">{formatINR(bill.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Discount</span>
              <span className="font-medium text-emerald-700 tabular-nums">
                − {formatINR(bill.discount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax</span>
              <span className="font-medium tabular-nums">+ {formatINR(bill.tax)}</span>
            </div>
            <Separator />
            <div className="flex justify-between text-base font-bold">
              <span>Grand Total</span>
              <span className="tabular-nums">{formatINR(bill.grandTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Paid</span>
              <span className="font-semibold text-emerald-700 tabular-nums">
                {formatINR(bill.totalPaid)}
              </span>
            </div>
            <Separator />
            <div className="flex justify-between text-base font-bold">
              <span>Outstanding Balance</span>
              <span
                className={`tabular-nums ${
                  bill.outstandingBalance > 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {formatINR(bill.outstandingBalance)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payment Ledger */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payment History ({payments.length})</CardTitle>
          <CardDescription>Immutable payment ledger linked to this bill</CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Date & Time</TableHead>
                <TableHead>Received By</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-6 text-muted-foreground">
                    No payments recorded against this bill yet.
                  </TableCell>
                </TableRow>
              ) : (
                payments.map((pay) => (
                  <TableRow key={pay._id}>
                    <TableCell className="font-mono text-xs font-semibold">{pay.reference}</TableCell>
                    <TableCell>{pay.mode}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(pay.paidAt)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {typeof pay.receivedBy === 'object' ? pay.receivedBy?.name : 'Staff'}
                    </TableCell>
                    <TableCell className="text-right font-bold text-emerald-700 tabular-nums">
                      {formatINR(pay.amount)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Dialogs */}
      <Dialog open={addItemOpen} onOpenChange={setAddItemOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Charge Item to {bill.billNumber}</DialogTitle>
            <DialogDescription>
              Subtotal, Grand Total, and Outstanding Balance are recalculated automatically on the
              server.
            </DialogDescription>
          </DialogHeader>
          <AddBillItemForm
            isSubmitting={addItemMutation.isPending}
            onCancel={() => setAddItemOpen(false)}
            onSubmit={async (payload) => {
              await addItemMutation.mutateAsync(payload);
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editingItem)} onOpenChange={(o) => !o && setEditingItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Charge Item — {bill.billNumber}</DialogTitle>
            <DialogDescription>
              Edit quantity, unit price, category, or description. Totals recalculate on the server.
            </DialogDescription>
          </DialogHeader>
          {editingItem && (
            <AddBillItemForm
              key={editingItem._id}
              initialData={editingItem}
              submitLabel="Save Charge Changes"
              isSubmitting={updateItemMutation.isPending}
              onCancel={() => setEditingItem(null)}
              onSubmit={async (payload) => {
                await updateItemMutation.mutateAsync({ itemId: editingItem._id, payload });
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Bill Payment</DialogTitle>
            <DialogDescription>
              Payment amount must be positive and cannot exceed the remaining balance.
            </DialogDescription>
          </DialogHeader>
          <PaymentForm
            bill={bill}
            isSubmitting={paymentMutation.isPending}
            onCancel={() => setPayOpen(false)}
            onSubmit={async (payload) => {
              await paymentMutation.mutateAsync(payload);
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={finOpen} onOpenChange={setFinOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust Discount & Tax</DialogTitle>
            <DialogDescription>
              Grand Total = Subtotal − Discount + Tax (computed on server).
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Discount Amount (₹)</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={discountRupees}
                onChange={(e) => setDiscountRupees(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Tax Amount (₹)</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={taxRupees}
                onChange={(e) => setTaxRupees(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setFinOpen(false)}>
                Cancel
              </Button>
              <Button disabled={finMutation.isPending} onClick={() => finMutation.mutate()}>
                Update Totals
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteItemId)}
        onOpenChange={(o) => !o && setDeleteItemId(null)}
        title="Remove Charge Item?"
        description="Removing this line item will recalculate the bill's Grand Total and Outstanding Balance."
        confirmLabel="Remove Item"
        variant="destructive"
        isPending={deleteItemMutation.isPending}
        onConfirm={() => deleteItemId && deleteItemMutation.mutate(deleteItemId)}
      />
    </div>
  );
}
