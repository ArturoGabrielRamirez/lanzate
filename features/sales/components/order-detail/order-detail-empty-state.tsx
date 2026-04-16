'use client';

import { Item } from '@/features/global/components/item/item';
import type { OrderDetailEmptyStateProps } from '@/features/sales/types/order-detail.types';
import { cn } from '@/features/shadcn/utils/cn';


export function OrderDetailEmptyState({
  icon,
  text,
  className,
}: OrderDetailEmptyStateProps) {
  return (
    <Item
      layout="vertical"
      variant="ghost"
      padding="sm"
      rounded="lg"
      icon={icon}
      label={text}
      iconVariant="muted"
      iconSize="md"
      labelSize="md"
      className={cn(
        'border border-dashed border-border',
        className
      )}
    />
  );
}
