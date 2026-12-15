import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Bill, PaymentMode } from '@/types/hims';
import { formatINR, paiseToRupees, rupeesToPaise } from '@/utils/format';

const PAYMENT_MODES: PaymentMode[] = ['Cash', 'UPI', 'Card', 'Bank Transfer'];

const paymentSchema = z.object({
  amountRupees: z.coerce.number().positive('Payment amount must be greater than zero'),
  mode: z.enum(['Cash', 'UPI', 'Card', 'Bank Transfer']),
  reference: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

type PaymentFormValues = z.infer<typeof paymentSchema>;

export function PaymentForm({
  bill,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: {
  bill: Bill;
  isSubmitting?: boolean;
  onSubmit: (payload: Record<string, unknown>) => Promise<void> | void;
  onCancel?: () => void;
}) {
  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    setError,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amountRupees: Number(paiseToRupees(bill.outstandingBalance)),
      mode: 'UPI',
      reference: '',
      notes: '',
    },
  });

  const mode = watch('mode');

  const submitHandler = async (values: PaymentFormValues) => {
    const amountPaise = rupeesToPaise(values.amountRupees);
    if (amountPaise <= 0) {
      setError('amountRupees', { message: 'Amount must be greater than zero' });
      return;
    }
    if (amountPaise > bill.outstandingBalance) {
      setError('amountRupees', {
        message: `Cannot exceed outstanding balance (${formatINR(bill.outstandingBalance)})`,
      });
      return;
    }

    await onSubmit({
      billId: bill._id,
      amount: amountPaise,
      mode: values.mode,
      ...(values.reference?.trim() ? { reference: values.reference.trim().toUpperCase() } : {}),
      notes: values.notes ?? '',
      idempotencyKey,
    });
  };

  return (
    <form onSubmit={handleSubmit(submitHandler)} className="flex flex-col gap-4">
      <div className="rounded-lg border bg-muted/40 p-3 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">Bill #{bill.billNumber}</p>
          <p className="text-sm font-medium">Outstanding Balance</p>
        </div>
        <p className="text-lg font-bold text-rose-700 tabular-nums">
          {formatINR(bill.outstandingBalance)}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="payAmount">Amount to Record (₹) *</Label>
          <Input
            id="payAmount"
            type="number"
            min="0.01"
            step="0.01"
            max={Number(paiseToRupees(bill.outstandingBalance))}
            {...register('amountRupees')}
          />
          {errors.amountRupees && (
            <p className="text-xs text-destructive">{errors.amountRupees.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="payMode">Payment Mode *</Label>
          <Select value={mode} onValueChange={(v) => setValue('mode', v as PaymentMode)}>
            <SelectTrigger id="payMode" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {PAYMENT_MODES.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="payRef">Reference / Transaction ID (Optional)</Label>
          <Input id="payRef" placeholder="Auto-generated if left blank" {...register('reference')} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="payNotes">Remarks (Optional)</Label>
          <Input id="payNotes" placeholder="e.g. Final settlement" {...register('notes')} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-3 border-t">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting || bill.outstandingBalance <= 0}>
          {isSubmitting ? 'Recording...' : 'Record Payment'}
        </Button>
      </div>
    </form>
  );
}
