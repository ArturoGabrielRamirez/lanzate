'use client';

import { useTranslations } from 'next-intl';

import type { LifecycleStatusBadgeProps } from '@/features/sales/types/components';
import { cn } from '@/features/shadcn/utils/cn';

const variants: Record<string, string> = {
  OPEN: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
  COMPLETED: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
  CANCELLED: 'bg-destructive/10 text-destructive border-destructive/20',
  QUOTE: 'bg-muted text-muted-foreground border-border',
};


export function LifecycleStatusBadge({ status }: LifecycleStatusBadgeProps) {
  const t = useTranslations('orders.lifecycleStatus');

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
        variants[status] ?? variants.QUOTE
      )}
    >
      {t(status as Parameters<typeof t>[0], { defaultValue: status })}
    </span>
  );
}
