import type * as React from 'react';

import type { BaseCardSize } from '@/features/global/types/base-card.types';
import type { ItemProps } from '@/features/global/types/item.types';

export interface DetailHeroCardProps {
  divided?: boolean;
  size?: BaseCardSize;
  className?: string;
  children: React.ReactNode;
}

export type DetailItemProps = Omit<ItemProps, 'layout' | 'size' | 'padding' | 'rounded' | 'variant'>;
