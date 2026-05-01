'use client';

import { Item } from '@/features/global/components/item/item';
import type { DetailItemProps } from '@/features/global/types/detail-hero-card.types';

export function DetailItem({
  iconVariant = 'muted',
  hover,
  className = 'pr-2',
  ...props
}: DetailItemProps) {
  return (
    <Item
      layout="horizontal"
      size="sm"
      padding="none"
      rounded="md"
      variant="ghost"
      iconVariant={iconVariant}
      hover={hover}
      className={className}
      {...props}
    />
  );
}
