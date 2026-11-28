
import type { ItemProps } from '@/features/global/types/item.types';

import type * as React from 'react';

export interface DetailHeroCardProps {
  /** Mono title in the header strip (no icon). */
  title: React.ReactNode;
  /** Right side of the header strip: a pencil or buttons. */
  action?: React.ReactNode;
  /** Bottom area under a border, e.g. a "see all" button. */
  footer?: React.ReactNode;
  /** Padding around the content. Default true; images and maps go flush with `false`. */
  padded?: boolean;
  className?: string;
  children: React.ReactNode;
}

export type DetailItemProps = Omit<ItemProps, 'layout' | 'size' | 'padding' | 'rounded' | 'variant'>;
