import { LucideIcon } from 'lucide-react';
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
  navy: 'bg-[#0f2942]/8 text-[#0f2942]',
  teal: 'bg-teal-50 text-teal-700',
  emerald: 'bg-emerald-50 text-emerald-700',
  rose: 'bg-rose-50 text-rose-700',
  amber: 'bg-amber-50 text-amber-700',
  sky: 'bg-sky-50 text-sky-700',
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'navy',
  onClick,
}: StatCardProps) {
  return (
    <Card
      onClick={onClick}
      className={cn(
        'border-border/70 shadow-xs transition-all',
        onClick && 'cursor-pointer hover:shadow-md hover:border-accent/40'
      )}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {title}
            </p>
            <p className="mt-2 text-xl xl:text-[22px] font-bold text-foreground tabular-nums break-words">
              {value}
            </p>
            {subtitle && (
              <p className="mt-1 text-xs text-muted-foreground leading-snug">{subtitle}</p>
            )}
          </div>
          <div className={cn('flex size-10 shrink-0 items-center justify-center rounded-lg', TONE_MAP[tone])}>
            <Icon className="size-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
