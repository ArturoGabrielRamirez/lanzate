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
      className="sticky top-0 z-50 "
      animate={{ y: isVisible ? '0%' : '-100%' }}
      transition={PRIVATE_HEADER_SPRING}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 rounded-[inherit] opacity-[0.65] mix-blend-overlay dark:opacity-[0.12] dark:mix-blend-normal"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)'/%3E%3C/svg%3E")`,
          backgroundRepeat: "repeat",
          backgroundSize: "200px 200px",
        }}
      />
      {children}
    </motion.header>
  );
}
