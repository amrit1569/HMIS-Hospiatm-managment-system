import { zodResolver } from '@hookform/resolvers/zod';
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
import { Textarea } from '@/components/ui/textarea';
import { Patient } from '@/types/hims';
import { toDateInputValue } from '@/utils/format';

function calculateAgeFromDobString(dobStr: string): number | null {
  if (!dobStr) return null;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return Math.max(0, Math.min(130, age));
}

const patientSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  dateOfBirth: z.string().optional(),
  age: z.coerce.number().int().min(0, 'Age must be >= 0').max(130, 'Invalid age'),
  gender: z.enum(['Male', 'Female', 'Other']),
  phone: z.string().trim().min(7, 'Phone number is required'),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown']),
  address: z.string().trim().min(3, 'Address is required'),
  emergencyContactName: z.string().trim().min(2, 'Emergency contact name is required'),
  emergencyContactRelation: z.string().trim().min(2, 'Relation is required'),
  emergencyContactPhone: z.string().trim().min(7, 'Emergency contact phone is required'),
  allergies: z.string().trim().optional(),
});

type PatientFormValues = z.infer<typeof patientSchema>;

interface PatientFormProps {
  initialData?: Patient | null;
  isSubmitting?: boolean;
  onSubmit: (payload: Record<string, unknown>) => Promise<void> | void;
  onCancel?: () => void;
}

export function PatientForm({
  initialData,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: PatientFormProps) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PatientFormValues>({
    resolver: zodResolver(patientSchema),
    defaultValues: {
      fullName: initialData?.fullName ?? '',
      dateOfBirth: toDateInputValue(initialData?.dateOfBirth),
      age: initialData?.age ?? 30,
      gender: initialData?.gender ?? 'Male',
      phone: initialData?.phone ?? '',
      email: initialData?.email ?? '',
      bloodGroup: (initialData?.bloodGroup as PatientFormValues['bloodGroup']) ?? 'Unknown',
      address: initialData?.address ?? '',
      emergencyContactName: initialData?.emergencyContact?.name ?? '',
      emergencyContactRelation: initialData?.emergencyContact?.relation ?? '',
      emergencyContactPhone: initialData?.emergencyContact?.phone ?? '',
      allergies: initialData?.allergies ?? '',
    },
  });

  const genderValue = watch('gender');
  const bloodValue = watch('bloodGroup');

  const submitHandler = async (values: PatientFormValues) => {
    await onSubmit({
      fullName: values.fullName,
      dateOfBirth: values.dateOfBirth ? values.dateOfBirth : null,
      age: values.age,
      gender: values.gender,
      phone: values.phone,
      email: values.email || '',
      bloodGroup: values.bloodGroup,
      address: values.address,
      emergencyContact: {
        name: values.emergencyContactName,
        relation: values.emergencyContactRelation,
        phone: values.emergencyContactPhone,
      },
      allergies: values.allergies || '',
    });
  };

  return (
    <form onSubmit={handleSubmit(submitHandler)} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="fullName">Full Name *</Label>
          <Input id="fullName" placeholder="e.g. Aarav Sharma" {...register('fullName')} />
          {errors.fullName && (
            <p className="text-xs text-destructive">{errors.fullName.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="dob">Date of Birth (Optional)</Label>
          <Input
            id="dob"
            type="date"
            {...register('dateOfBirth', {
              onChange: (e) => {
                const computed = calculateAgeFromDobString(e.target.value);
                if (computed !== null) {
                  setValue('age', computed, { shouldValidate: true });
                }
              },
            })}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="age">Age (Years) *</Label>
          <Input id="age" type="number" min={0} max={130} {...register('age')} />
          {errors.age && <p className="text-xs text-destructive">{errors.age.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="gender">Gender *</Label>
          <Select
            value={genderValue}
            onValueChange={(v) => setValue('gender', v as PatientFormValues['gender'])}
          >
            <SelectTrigger id="gender" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="Male">Male</SelectItem>
                <SelectItem value="Female">Female</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="phone">Phone Number *</Label>
          <Input id="phone" placeholder="+91-9876543210" {...register('phone')} />
          {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="bloodGroup">Blood Group</Label>
          <Select
            value={bloodValue}
            onValueChange={(v) => setValue('bloodGroup', v as PatientFormValues['bloodGroup'])}
          >
            <SelectTrigger id="bloodGroup" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'].map((bg) => (
                  <SelectItem key={bg} value={bg}>
                    {bg}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="email">Email (Optional)</Label>
          <Input id="email" type="email" placeholder="patient@demo.mail" {...register('email')} />
          {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="address">Address *</Label>
          <Textarea id="address" rows={2} placeholder="Street, city, state" {...register('address')} />
          {errors.address && <p className="text-xs text-destructive">{errors.address.message}</p>}
        </div>

        <div className="sm:col-span-2 pt-2 border-t">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Emergency Contact
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ecName">Contact Name *</Label>
              <Input id="ecName" placeholder="Relative name" {...register('emergencyContactName')} />
              {errors.emergencyContactName && (
                <p className="text-xs text-destructive">{errors.emergencyContactName.message}</p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ecRel">Relation *</Label>
              <Input id="ecRel" placeholder="Spouse / Parent" {...register('emergencyContactRelation')} />
              {errors.emergencyContactRelation && (
                <p className="text-xs text-destructive">{errors.emergencyContactRelation.message}</p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ecPhone">Contact Phone *</Label>
              <Input id="ecPhone" placeholder="+91-98..." {...register('emergencyContactPhone')} />
              {errors.emergencyContactPhone && (
                <p className="text-xs text-destructive">{errors.emergencyContactPhone.message}</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="allergies">Known Allergies (Optional)</Label>
          <Input id="allergies" placeholder="e.g. Penicillin, Sulfa, None" {...register('allergies')} />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-3 border-t">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : initialData ? 'Update Patient' : 'Register Patient'}
        </Button>
      </div>
    </form>
  );
}
