import { ArrowUpRight, LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'navy' | 'teal' | 'emerald' | 'rose' | 'amber' | 'sky';
  onClick?: () => void;
}

const TONE_MAP = {
  navy: {
    icon: 'bg-[#0f2942]/8 text-[#0f2942] ring-1 ring-[#0f2942]/10',
    bar: 'from-[#0f2942] to-[#1e4b75]',
  },
  teal: {
    icon: 'bg-teal-500/10 text-teal-700 ring-1 ring-teal-500/20',
    bar: 'from-teal-500 to-emerald-500',
  },
  emerald: {
    icon: 'bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/20',
    bar: 'from-emerald-500 to-teal-500',
  },
  rose: {
    icon: 'bg-rose-500/10 text-rose-700 ring-1 ring-rose-500/20',
    bar: 'from-rose-500 to-pink-500',
  },
  amber: {
    icon: 'bg-amber-500/12 text-amber-700 ring-1 ring-amber-500/25',
    bar: 'from-amber-500 to-orange-500',
  },
  sky: {
    icon: 'bg-sky-500/10 text-sky-700 ring-1 ring-sky-500/20',
    bar: 'from-sky-500 to-indigo-500',
  },
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'navy',
  onClick,
}: StatCardProps) {
  const styles = TONE_MAP[tone];

  return (
    <Card
      onClick={onClick}
      className={cn(
        'group relative overflow-hidden py-0 gap-0 border-slate-200/80 transition-all duration-200',
        onClick &&
          'cursor-pointer hover:-translate-y-0.5 hover:shadow-md hover:border-teal-500/35'
      )}
    >
      <div className={cn('h-0.5 w-full bg-gradient-to-r opacity-75', styles.bar)} />
      <CardContent className="p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">
            {title}
          </p>
          <div
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105',
              styles.icon
            )}
          >
            <Icon className="size-4" />
          </div>
        </div>
        <p className="mt-1 text-lg sm:text-xl xl:text-[22px] font-bold tracking-tight text-slate-900 tabular-nums truncate">
          {value}
        </p>
        {subtitle && (
          <div className="mt-2 flex items-center justify-between gap-1.5">
            <p className="text-[11px] text-slate-500 leading-tight truncate">{subtitle}</p>
            {onClick && (
              <ArrowUpRight className="size-3.5 shrink-0 text-slate-400 opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-teal-600" />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
