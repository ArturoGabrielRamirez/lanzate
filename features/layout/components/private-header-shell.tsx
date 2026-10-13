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
 * driven by PrivateHeaderProvider's visibility context. The bottom rule
 * runs edge to edge, matching the chrome bars on the public industrial
 * pages — the fill itself stays transparent here (it's toggled further
 * down, in PrivateHeaderNavScrollContainer) so page banners like
 * StoreHeaderBar/ProfileHeaderBar can still bleed up behind it pre-scroll.
 * No grain texture here, to stay visually identical to IndustrialLandingHeader.
 */
export function PrivateHeaderShell({ children }: PrivateHeaderShellProps) {
  const { isVisible } = usePrivateHeader();

  return (
    <motion.header
      className="sticky top-0 z-50 w-full border-b border-border"
      animate={{ y: isVisible ? '0%' : '-100%' }}
      transition={PRIVATE_HEADER_SPRING}
    >
      {children}
    </motion.header>
  );
}
