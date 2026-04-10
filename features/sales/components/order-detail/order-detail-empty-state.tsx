'use client';

import type { OrderDetailEmptyStateProps } from '@/features/sales/types/order-detail.types';
import { cn } from '@/features/shadcn/utils/cn';


export function OrderDetailEmptyState({
  icon,
  text,
  className,
  paddingClassName = 'py-12',
}: OrderDetailEmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5',
        paddingClassName,
        className
      )}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50 ring-1 ring-border shadow-sm">
        {icon}
      </div>
      <p className="text-sm font-medium text-muted-foreground">{text}</p>
    </div>
  );
}

