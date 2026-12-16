import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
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
import { Bed, Doctor, Patient, Ward } from '@/types/hims';
import { formatINR, getLocalDateTimeInput } from '@/utils/format';

const admissionSchema = z.object({
  patientId: z.string().min(1, 'Select a patient'),
  doctorId: z.string().min(1, 'Select attending doctor'),
  department: z.string().trim().min(2, 'Department is required'),
  bedId: z.string().min(1, 'Select an available bed'),
  admissionAt: z.string().min(1, 'Admission date & time is required'),
  admissionReason: z.string().trim().min(3, 'Admission reason is required'),
});

type AdmissionFormValues = z.infer<typeof admissionSchema>;

interface AdmissionFormProps {
  patients: Patient[];
  doctors: Doctor[];
  beds: Bed[];
  defaultPatientId?: string;
  isSubmitting?: boolean;
  onSubmit: (payload: Record<string, unknown>) => Promise<void> | void;
  onCancel?: () => void;
}

export function AdmissionForm({
  patients,
  doctors,
  beds,
  defaultPatientId = '',
  isSubmitting = false,
  onSubmit,
  onCancel,
}: AdmissionFormProps) {
  const activeDoctors = doctors.filter((d) => d.active);
  const availableBeds = beds.filter((b) => b.status === 'Available');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<AdmissionFormValues>({
    resolver: zodResolver(admissionSchema),
    defaultValues: {
      patientId: defaultPatientId,
      doctorId: '',
      department: '',
      bedId: '',
      admissionAt: getLocalDateTimeInput(),
      admissionReason: '',
    },
  });

  const patientId = watch('patientId');
  const doctorId = watch('doctorId');
  const bedId = watch('bedId');

  useEffect(() => {
    const doc = activeDoctors.find((d) => d._id === doctorId);
    if (doc) setValue('department', doc.department);
  }, [doctorId, activeDoctors, setValue]);

  const submitHandler = async (values: AdmissionFormValues) => {
    await onSubmit({
      ...values,
      admissionAt: new Date(values.admissionAt).toISOString(),
    });
  };

  return (
    <form onSubmit={handleSubmit(submitHandler)} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="admPatient">Patient *</Label>
          <Select value={patientId} onValueChange={(v) => setValue('patientId', v)}>
            <SelectTrigger id="admPatient" className="w-full">
              <SelectValue placeholder="Select patient to admit" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {patients.map((p) => (
                  <SelectItem key={p._id} value={p._id}>
                    {p.uhid} — {p.fullName} ({p.age}y, {p.gender})
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {errors.patientId && (
            <p className="text-xs text-destructive">{errors.patientId.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="admDoctor">Attending Doctor *</Label>
          <Select value={doctorId} onValueChange={(v) => setValue('doctorId', v)}>
            <SelectTrigger id="admDoctor" className="w-full">
              <SelectValue placeholder="Select doctor" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {activeDoctors.map((d) => (
                  <SelectItem key={d._id} value={d._id}>
                    {d.name} ({d.department})
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {errors.doctorId && <p className="text-xs text-destructive">{errors.doctorId.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="admDept">Department *</Label>
          <Input id="admDept" placeholder="Department" {...register('department')} />
          {errors.department && (
            <p className="text-xs text-destructive">{errors.department.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="admBed">
            Allocate Available Bed * ({availableBeds.length} available)
          </Label>
          <Select value={bedId} onValueChange={(v) => setValue('bedId', v)}>
            <SelectTrigger id="admBed" className="w-full">
              <SelectValue
                placeholder={
                  availableBeds.length > 0
                    ? 'Select an available bed'
                    : 'No available beds currently'
                }
              />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {availableBeds.map((b) => {
                  const wardName =
                    typeof b.wardId === 'object' ? (b.wardId as Ward).name : 'Ward';
                  return (
                    <SelectItem key={b._id} value={b._id}>
                      {b.bedNumber} — {wardName} ({b.type}) • {formatINR(b.dailyRate)}/day
                    </SelectItem>
                  );
                })}
              </SelectGroup>
            </SelectContent>
          </Select>
          {errors.bedId && <p className="text-xs text-destructive">{errors.bedId.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="admAt">Admission Date & Time *</Label>
          <Input id="admAt" type="datetime-local" {...register('admissionAt')} />
          {errors.admissionAt && (
            <p className="text-xs text-destructive">{errors.admissionAt.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="admReason">Reason for Admission *</Label>
          <Textarea
            id="admReason"
            rows={3}
            placeholder="Clinical indication for inpatient admission"
            {...register('admissionReason')}
          />
          {errors.admissionReason && (
            <p className="text-xs text-destructive">{errors.admissionReason.message}</p>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-3 border-t">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting || availableBeds.length === 0}>
          {isSubmitting ? 'Admitting...' : 'Admit & Allocate Bed'}
        </Button>
      </div>
    </form>
  );
}
