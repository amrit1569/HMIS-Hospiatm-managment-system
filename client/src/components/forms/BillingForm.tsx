import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useEffect, useMemo } from 'react';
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
import { Admission, Bed, BillItem, BillItemCategory, Patient, Ward } from '@/types/hims';
import { formatINR, paiseToRupees, rupeesToPaise } from '@/utils/format';

const BILL_CATEGORIES: BillItemCategory[] = [
  'Consultation',
  'Room/Bed',
  'Procedure',
  'Lab',
  'Pharmacy',
  'Other',
];

const billItemSchema = z.object({
  category: z.enum(['Consultation', 'Room/Bed', 'Procedure', 'Lab', 'Pharmacy', 'Other']),
  description: z.string().trim().min(2, 'Description is required'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
  unitPriceRupees: z.coerce.number().min(0, 'Unit price cannot be negative'),
});

type BillItemValues = z.infer<typeof billItemSchema>;

export function AddBillItemForm({
  initialData,
  isSubmitting = false,
  onSubmit,
  onCancel,
  submitLabel = 'Add Charge Item',
}: {
  initialData?: BillItem | null;
  isSubmitting?: boolean;
  onSubmit: (payload: {
    category: BillItemCategory;
    description: string;
    quantity: number;
    unitPrice: number;
  }) => Promise<void> | void;
  onCancel?: () => void;
  submitLabel?: string;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<BillItemValues>({
    resolver: zodResolver(billItemSchema),
    defaultValues: {
      category: initialData?.category ?? 'Room/Bed',
      description: initialData?.description ?? '',
      quantity: initialData?.quantity ?? 1,
      unitPriceRupees: initialData ? Number(paiseToRupees(initialData.unitPrice)) : 1500,
    },
  });

  const categoryVal = watch('category');
  const qty = watch('quantity') || 1;
  const price = watch('unitPriceRupees') || 0;

  const submitHandler = async (values: BillItemValues) => {
    await onSubmit({
      category: values.category,
      description: values.description,
      quantity: values.quantity,
      unitPrice: rupeesToPaise(values.unitPriceRupees),
    });
  };

  return (
    <form onSubmit={handleSubmit(submitHandler)} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="itemCat">Charge Category *</Label>
          <Select
            value={categoryVal}
            onValueChange={(v) => setValue('category', v as BillItemCategory)}
          >
            <SelectTrigger id="itemCat" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {BILL_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="itemQty">Quantity *</Label>
          <Input id="itemQty" type="number" min={1} {...register('quantity')} />
          {errors.quantity && <p className="text-xs text-destructive">{errors.quantity.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="itemDesc">Description *</Label>
          <Input
            id="itemDesc"
            placeholder="e.g. Private Ward Bed Charge (2 days)"
            {...register('description')}
          />
          {errors.description && (
            <p className="text-xs text-destructive">{errors.description.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="itemPrice">Unit Price (₹) *</Label>
          <Input
            id="itemPrice"
            type="number"
            min={0}
            step="0.01"
            {...register('unitPriceRupees')}
          />
          {errors.unitPriceRupees && (
            <p className="text-xs text-destructive">{errors.unitPriceRupees.message}</p>
          )}
        </div>

        <div className="flex flex-col justify-end rounded-lg bg-muted/50 px-3 py-2 border">
          <span className="text-xs text-muted-foreground">Line Preview (calculated on server)</span>
          <span className="text-base font-bold tabular-nums">
            {formatINR(rupeesToPaise(qty * price))}
          </span>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-3 border-t">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

const createBillSchema = z.object({
  admissionId: z.string().min(1, 'Select an admitted patient'),
  category: z.enum(['Consultation', 'Room/Bed', 'Procedure', 'Lab', 'Pharmacy', 'Other']),
  description: z.string().trim().min(2, 'Initial charge description is required'),
  quantity: z.coerce.number().int().min(1),
  unitPriceRupees: z.coerce.number().min(0),
  discountRupees: z.coerce.number().min(0),
  taxRupees: z.coerce.number().min(0),
});

type CreateBillValues = z.infer<typeof createBillSchema>;

export function BillingForm({
  admissions,
  existingAdmissionIds,
  defaultAdmissionId = '',
  isSubmitting = false,
  onSubmit,
  onCancel,
}: {
  admissions: Admission[];
  existingAdmissionIds: Set<string>;
  defaultAdmissionId?: string;
  isSubmitting?: boolean;
  onSubmit: (payload: Record<string, unknown>) => Promise<void> | void;
  onCancel?: () => void;
}) {
  const unbilledAdmissions = useMemo(
    () => admissions.filter((a) => !existingAdmissionIds.has(a._id)),
    [admissions, existingAdmissionIds]
  );

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateBillValues>({
    resolver: zodResolver(createBillSchema),
    defaultValues: {
      admissionId: '',
      category: 'Room/Bed',
      description: 'Room & Bed Stay Charges',
      quantity: 1,
      unitPriceRupees: 1500,
      discountRupees: 0,
      taxRupees: 0,
    },
  });

  const admissionId = watch('admissionId');
  const category = watch('category');

  const handleAdmissionChange = useCallback(
    (admId: string) => {
      setValue('admissionId', admId);
      const adm = unbilledAdmissions.find((a) => a._id === admId);
      if (adm && typeof adm.bedId === 'object') {
        const bed = adm.bedId as Bed;
        const wardName = typeof bed.wardId === 'object' ? (bed.wardId as Ward).name : 'Ward';
        setValue('description', `${wardName} (${bed.bedNumber}) Daily Bed Charge`);
        setValue('unitPriceRupees', bed.dailyRate / 100);
      }
    },
    [unbilledAdmissions, setValue]
  );

  useEffect(() => {
    if (!defaultAdmissionId || admissionId) return;
    if (unbilledAdmissions.some((a) => a._id === defaultAdmissionId)) {
      handleAdmissionChange(defaultAdmissionId);
    }
  }, [defaultAdmissionId, admissionId, unbilledAdmissions, handleAdmissionChange]);

  const submitHandler = async (values: CreateBillValues) => {
    await onSubmit({
      admissionId: values.admissionId,
      items: [
        {
          category: values.category,
          description: values.description,
          quantity: values.quantity,
          unitPrice: rupeesToPaise(values.unitPriceRupees),
        },
      ],
      discount: rupeesToPaise(values.discountRupees),
      tax: rupeesToPaise(values.taxRupees),
    });
  };

  return (
    <form onSubmit={handleSubmit(submitHandler)} className="flex flex-col gap-4 min-w-0">
      <div className="flex flex-col gap-1.5 min-w-0">
        <Label htmlFor="billAdm">IPD Admission *</Label>
        <Select value={admissionId} onValueChange={handleAdmissionChange}>
          <SelectTrigger id="billAdm" className="w-full">
            <SelectValue
              placeholder={
                unbilledAdmissions.length > 0
                  ? 'Select admission without an existing bill'
                  : 'All active admissions already have bills'
              }
            />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {unbilledAdmissions.map((adm) => {
                const pat = adm.patientId as Patient;
                return (
                  <SelectItem key={adm._id} value={adm._id}>
                    {adm.admissionNumber} — {pat.fullName} ({pat.uhid})
                  </SelectItem>
                );
              })}
            </SelectGroup>
          </SelectContent>
        </Select>
        {errors.admissionId && (
          <p className="text-xs text-destructive">{errors.admissionId.message}</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="initCat">First Charge Category *</Label>
          <Select
            value={category}
            onValueChange={(v) => setValue('category', v as BillItemCategory)}
          >
            <SelectTrigger id="initCat" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {BILL_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="initQty">Quantity *</Label>
          <Input id="initQty" type="number" min={1} {...register('quantity')} />
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="initDesc">Charge Description *</Label>
          <Input id="initDesc" {...register('description')} />
          {errors.description && (
            <p className="text-xs text-destructive">{errors.description.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="initPrice">Unit Price (₹) *</Label>
          <Input id="initPrice" type="number" min={0} step="0.01" {...register('unitPriceRupees')} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="initDisc">Discount (₹)</Label>
          <Input id="initDisc" type="number" min={0} step="0.01" {...register('discountRupees')} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="initTax">Tax (₹)</Label>
          <Input id="initTax" type="number" min={0} step="0.01" {...register('taxRupees')} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-3 border-t">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting || unbilledAdmissions.length === 0}>
          {isSubmitting ? 'Generating...' : 'Generate Bill'}
        </Button>
      </div>
    </form>
  );
}
