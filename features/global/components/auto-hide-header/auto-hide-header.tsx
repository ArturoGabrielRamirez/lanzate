'use client';

import { motion } from 'motion/react';

import { AUTO_HIDE_HEADER_SPRING } from '@/features/global/constants/auto-hide-header.constants';
import type { AutoHideHeaderProps } from '@/features/global/types/auto-hide-header.types';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Sticky bar that slides off the top of the screen and back, on a spring, as `isVisible`
 * changes. It has no data and no scroll logic of its own: whoever owns the visibility
 * (useAutoHideHeader, or a provider built on it) passes it in. Colors, borders and content
 * come from the caller.
 */
export function AutoHideHeader({ isVisible, as = 'header', className, children }: AutoHideHeaderProps) {
  const Component = as === 'div' ? motion.div : motion.header;

  return (
    <Component
      className={cn('sticky top-0 z-50 w-full', className)}
      animate={{ y: isVisible ? '0%' : '-100%' }}
      transition={AUTO_HIDE_HEADER_SPRING}
    >
      {children}
    </Component>
  );
}
