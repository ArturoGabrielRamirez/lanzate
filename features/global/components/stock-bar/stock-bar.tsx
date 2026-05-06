import type { StockBarProps } from '@/features/global/types/stock-bar.types';
import { cn } from '@/features/shadcn/utils/cn';

export function StockBar({ value, threshold, className }: StockBarProps) {
  const isEmpty = value === 0;
  const isLow = !isEmpty && value <= threshold;
  const fillPct = isEmpty ? 100 : Math.min((value / (threshold * 2)) * 100, 100);

  return (
    <div
      role="img"
      aria-label={`Stock: ${value} units, threshold ${threshold}`}
      className={cn('relative h-1 w-16 overflow-hidden rounded-full bg-muted', className)}
    >
      <div
        className={cn(
          'absolute inset-y-0 left-0 rounded-full',
          isEmpty ? 'bg-destructive/40' : isLow ? 'bg-amber-500' : 'bg-emerald-500'
        )}
        style={{ width: `${fillPct}%` }}
      />
    </div>
  );
}
