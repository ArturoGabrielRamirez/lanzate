import type { BalanceLineProps } from '@/features/cash-registers/types/cash-registers.types';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * One label/amount line of a balance block (stage 17): the label on the left
 * (with an optional note under it) and the amount on the right, tabular. A
 * `strong` line is a subtotal or total.
 */
export function BalanceLine({ label, value, note, strong = false, className }: BalanceLineProps) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 py-1.5 text-sm', strong && 'font-semibold', className)}>
      <dt className="min-w-0">
        <span className={cn(!strong && 'text-muted-foreground')}>{label}</span>
        {note && <span className="block text-xs font-normal text-muted-foreground">{note}</span>}
      </dt>
      <dd className="shrink-0 text-right font-mono tabular-nums">{value}</dd>
    </div>
  );
}
