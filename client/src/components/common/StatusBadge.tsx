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

const DOT_COLORS: Record<string, string> = {
  Available: 'bg-emerald-500',
  Occupied: 'bg-rose-500',
  Cleaning: 'bg-orange-500',
  Maintenance: 'bg-slate-400',
  Booked: 'bg-sky-500',
  Confirmed: 'bg-indigo-500',
  'Checked-in': 'bg-teal-500',
  Completed: 'bg-emerald-500',
  Cancelled: 'bg-rose-500',
  Admitted: 'bg-sky-500',
  Discharged: 'bg-slate-400',
  'Completed with Admin Override': 'bg-amber-500',
  'Against Medical Advice': 'bg-rose-500',
  Unpaid: 'bg-rose-500',
  'Partially Paid': 'bg-amber-500',
  Paid: 'bg-emerald-500',
  Requested: 'bg-sky-500',
  'Sample Collected': 'bg-indigo-500',
  'In Progress': 'bg-amber-500',
  Urgent: 'bg-rose-500',
  Routine: 'bg-slate-400',
  Active: 'bg-emerald-500',
  Inactive: 'bg-slate-400',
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
  const dot = DOT_COLORS[status] ?? 'bg-slate-400';

  return (
    <Badge
      variant="outline"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-semibold px-2.5 py-0.5 text-[11px] whitespace-nowrap',
        style,
        className
      )}
    >
      <span className={cn('size-1.5 rounded-full shrink-0', dot)} />
      {status}
    </Badge>
  );
}
