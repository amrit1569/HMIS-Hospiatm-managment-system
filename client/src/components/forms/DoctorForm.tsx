import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Doctor } from '@/types/hims';
import { rupeesToPaise } from '@/utils/format';

const doctorSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().trim().min(7, 'Phone is required'),
  department: z.string().trim().min(2, 'Department is required'),
  speciality: z.string().trim().min(2, 'Speciality is required'),
  qualification: z.string().trim().min(2, 'Qualification is required'),
  consultationFeeRupees: z.coerce.number().min(0, 'Fee cannot be negative'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm'),
  daysText: z.string().trim().min(2, 'Provide working days'),
  active: z.boolean(),
});

type DoctorFormValues = z.infer<typeof doctorSchema>;

interface DoctorFormProps {
  initialData?: Doctor | null;
  isSubmitting?: boolean;
  onSubmit: (payload: Record<string, unknown>) => Promise<void> | void;
  onCancel?: () => void;
}

export function DoctorForm({
  initialData,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: DoctorFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<DoctorFormValues>({
    resolver: zodResolver(doctorSchema),
    defaultValues: {
      name: initialData?.name ?? '',
      email: initialData?.email ?? '',
      phone: initialData?.phone ?? '',
      department: initialData?.department ?? 'General Medicine',
      speciality: initialData?.speciality ?? '',
      qualification: initialData?.qualification ?? 'MBBS, MD',
      consultationFeeRupees: initialData ? initialData.consultationFee / 100 : 600,
      startTime: initialData?.availability?.startTime ?? '09:00',
      endTime: initialData?.availability?.endTime ?? '17:00',
      daysText: initialData?.availability?.days?.join(', ') ?? 'Mon, Tue, Wed, Thu, Fri, Sat',
      active: initialData?.active ?? true,
    },
  });

  const activeVal = watch('active');

  const submitHandler = async (values: DoctorFormValues) => {
    const days = values.daysText
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean);
    await onSubmit({
      name: values.name,
      email: values.email,
      phone: values.phone,
      department: values.department,
      speciality: values.speciality,
      qualification: values.qualification,
      consultationFee: rupeesToPaise(values.consultationFeeRupees),
      availability: {
        days: days.length > 0 ? days : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        startTime: values.startTime,
        endTime: values.endTime,
        slotDurationMinutes: 30,
      },
      active: values.active,
    });
  };

  return (
    <form onSubmit={handleSubmit(submitHandler)} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="docName">Doctor Name *</Label>
          <Input id="docName" placeholder="Dr. Kavita Rao" {...register('name')} />
          {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="docEmail">Email *</Label>
          <Input id="docEmail" type="email" placeholder="doctor@hims.demo" {...register('email')} />
          {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="docPhone">Phone *</Label>
          <Input id="docPhone" placeholder="+91-98450..." {...register('phone')} />
          {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="docDept">Department *</Label>
          <Input id="docDept" placeholder="Cardiology" {...register('department')} />
          {errors.department && (
            <p className="text-xs text-destructive">{errors.department.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="docSpec">Speciality *</Label>
          <Input id="docSpec" placeholder="Interventional Cardiology" {...register('speciality')} />
          {errors.speciality && (
            <p className="text-xs text-destructive">{errors.speciality.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="docQual">Qualification *</Label>
          <Input id="docQual" placeholder="MD, DM" {...register('qualification')} />
          {errors.qualification && (
            <p className="text-xs text-destructive">{errors.qualification.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="docFee">Consultation Fee (₹) *</Label>
          <Input
            id="docFee"
            type="number"
            min={0}
            step="0.01"
            {...register('consultationFeeRupees')}
          />
          {errors.consultationFeeRupees && (
            <p className="text-xs text-destructive">{errors.consultationFeeRupees.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="docDays">Available Days (comma-separated) *</Label>
          <Input id="docDays" placeholder="Mon, Tue, Wed, Thu, Fri" {...register('daysText')} />
          {errors.daysText && <p className="text-xs text-destructive">{errors.daysText.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="docStart">Shift Start (HH:mm) *</Label>
          <Input id="docStart" type="time" {...register('startTime')} />
          {errors.startTime && (
            <p className="text-xs text-destructive">{errors.startTime.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="docEnd">Shift End (HH:mm) *</Label>
          <Input id="docEnd" type="time" {...register('endTime')} />
          {errors.endTime && <p className="text-xs text-destructive">{errors.endTime.message}</p>}
        </div>

        <div className="flex items-center justify-between rounded-lg border px-3 py-2.5 sm:col-span-2">
          <div>
            <p className="text-sm font-medium">Active Doctor Profile</p>
            <p className="text-xs text-muted-foreground">
              Only active doctors appear in appointment booking & admissions.
            </p>
          </div>
          <Switch checked={activeVal} onCheckedChange={(checked) => setValue('active', checked)} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-3 border-t">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : initialData ? 'Save Changes' : 'Add Doctor'}
        </Button>
      </div>
    </form>
  );
}
