import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const STATUS_STYLES: Record<string, string> = {
  // Bed statuses
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50',
  Occupied: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-50',
  Cleaning: 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-50',
  Maintenance: 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-100',

  // Appointment statuses
  Booked: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-50',
  Confirmed: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-50',
  'Checked-in': 'bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-50',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-50',

  // Admission & Discharge
  Admitted: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-50',
  Discharged: 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-100',
  'Completed with Admin Override': 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-50',
  'Against Medical Advice': 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-50',

  // Billing
  Unpaid: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-50',
  'Partially Paid': 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-50',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50',

  // Lab
  Requested: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-50',
  'Sample Collected': 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-50',
  'In Progress': 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-50',
  Urgent: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-50',
  Routine: 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-100',

  // Generic active
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-100',
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const style =
    STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-100';

  return (
    <Badge
      variant="outline"
      className={cn('font-medium px-2.5 py-0.5 text-xs whitespace-nowrap', style, className)}
    >
      {status}
    </Badge>
  );
}
