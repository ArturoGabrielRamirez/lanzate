'use client';

import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import type { OrderDetailEmptyStateProps } from '@/features/sales/types/order-detail.types';


export function OrderDetailEmptyState({
  icon,
  text,
  className,
}: OrderDetailEmptyStateProps) {
  return (
    <EmptyState
      size="compact"
      icon={icon}
      title={text}
      iconVariant="muted"
      rounded="control"
      className={className}
    />
  );
}
