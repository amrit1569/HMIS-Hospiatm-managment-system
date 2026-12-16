import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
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
import { appointmentsApi } from '@/services/himsApi';
import { Doctor, Patient } from '@/types/hims';
import { formatINR, getTodayDateKey } from '@/utils/format';

const TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
];

const appointmentSchema = z.object({
  patientId: z.string().min(1, 'Select a patient'),
  doctorId: z.string().min(1, 'Select a doctor'),
  department: z.string().trim().min(2, 'Department is required'),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date'),
  timeSlot: z.string().min(4, 'Select a time slot'),
  reason: z.string().trim().min(2, 'Reason for visit is required'),
});

type AppointmentFormValues = z.infer<typeof appointmentSchema>;

interface AppointmentFormProps {
  patients: Patient[];
  doctors: Doctor[];
  defaultPatientId?: string;
  isSubmitting?: boolean;
  onSubmit: (payload: AppointmentFormValues) => Promise<void> | void;
  onCancel?: () => void;
}

export function AppointmentForm({
  patients,
  doctors,
  defaultPatientId = '',
  isSubmitting = false,
  onSubmit,
  onCancel,
}: AppointmentFormProps) {
  const activeDoctors = doctors.filter((d) => d.active);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<AppointmentFormValues>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      patientId: defaultPatientId,
      doctorId: '',
      department: '',
      appointmentDate: getTodayDateKey(),
      timeSlot: '10:00',
      reason: '',
    },
  });

  const selectedPatientId = watch('patientId');
  const selectedDoctorId = watch('doctorId');
  const selectedDate = watch('appointmentDate');
  const selectedSlot = watch('timeSlot');

  const doctorDayAppointmentsQuery = useQuery({
    queryKey: ['appointments', 'slot-check', selectedDoctorId, selectedDate],
    queryFn: () =>
      appointmentsApi.list({
        doctorId: selectedDoctorId,
        date: selectedDate,
        limit: 100,
      }),
    enabled: Boolean(selectedDoctorId && selectedDate),
  });

  const bookedSlots = new Set(
    (doctorDayAppointmentsQuery.data?.data ?? [])
      .filter((a) => a.status === 'Booked' || a.status === 'Confirmed' || a.status === 'Checked-in')
      .map((a) => a.timeSlot)
  );

  useEffect(() => {
    const doc = activeDoctors.find((d) => d._id === selectedDoctorId);
    if (doc) {
      setValue('department', doc.department);
    }
  }, [selectedDoctorId, activeDoctors, setValue]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="aptPatient">Patient *</Label>
          <Select value={selectedPatientId} onValueChange={(v) => setValue('patientId', v)}>
            <SelectTrigger id="aptPatient" className="w-full">
              <SelectValue placeholder="Choose registered patient" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {patients.map((p) => (
                  <SelectItem key={p._id} value={p._id}>
                    {p.uhid} — {p.fullName} ({p.phone})
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {errors.patientId && (
            <p className="text-xs text-destructive">{errors.patientId.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="aptDoctor">Consulting Doctor *</Label>
          <Select value={selectedDoctorId} onValueChange={(v) => setValue('doctorId', v)}>
            <SelectTrigger id="aptDoctor" className="w-full">
              <SelectValue placeholder="Choose doctor" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {activeDoctors.map((d) => (
                  <SelectItem key={d._id} value={d._id}>
                    {d.name} • {d.department} ({formatINR(d.consultationFee)})
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {errors.doctorId && <p className="text-xs text-destructive">{errors.doctorId.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="aptDept">Department *</Label>
          <Input id="aptDept" placeholder="Auto-filled from doctor" {...register('department')} />
          {errors.department && (
            <p className="text-xs text-destructive">{errors.department.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="aptDate">Appointment Date *</Label>
          <Input id="aptDate" type="date" {...register('appointmentDate')} />
          {errors.appointmentDate && (
            <p className="text-xs text-destructive">{errors.appointmentDate.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="aptSlot">Time Slot *</Label>
          <Select value={selectedSlot} onValueChange={(v) => setValue('timeSlot', v)}>
            <SelectTrigger id="aptSlot" className="w-full">
              <SelectValue placeholder="Select slot" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {TIME_SLOTS.map((slot) => {
                  const isBooked = bookedSlots.has(slot);
                  return (
                    <SelectItem key={slot} value={slot} disabled={isBooked}>
                      {isBooked ? `${slot} (Booked)` : slot}
                    </SelectItem>
                  );
                })}
              </SelectGroup>
            </SelectContent>
          </Select>
          {errors.timeSlot && <p className="text-xs text-destructive">{errors.timeSlot.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="aptReason">Reason for Visit *</Label>
          <Textarea
            id="aptReason"
            rows={3}
            placeholder="Chief complaint or follow-up reason"
            {...register('reason')}
          />
          {errors.reason && <p className="text-xs text-destructive">{errors.reason.message}</p>}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-3 border-t">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Booking...' : 'Book Appointment'}
        </Button>
      </div>
    </form>
  );
}
