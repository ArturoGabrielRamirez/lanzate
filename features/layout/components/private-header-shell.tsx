'use client';

import { motion } from 'motion/react';

import { PRIVATE_HEADER_SPRING } from '@/features/global/constants/ui.constants';
import { usePrivateHeader } from '@/features/layout/hooks/use-private-header';

interface PrivateHeaderShellProps {
  children: React.ReactNode;
}

/**
 * PrivateHeaderShell (Client Component)
 *
 * Animates the sticky header off/on screen based on scroll direction,
 * driven by PrivateHeaderProvider's visibility context.
 */
export function PrivateHeaderShell({ children }: PrivateHeaderShellProps) {
  const { isVisible } = usePrivateHeader();

  return (
    <motion.header
      className="sticky top-0 z-50 bg-background/20 backdrop-blur-sm"
      animate={{ y: isVisible ? '0%' : '-100%' }}
      transition={PRIVATE_HEADER_SPRING}
    >
      {children}
    </motion.header>
  );
}
