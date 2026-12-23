'use client';

import { AutoHideHeader } from '@/features/global/components/auto-hide-header/auto-hide-header';
import { usePrivateHeader } from '@/features/layout/hooks/use-private-header';

interface PrivateHeaderShellProps {
  children: React.ReactNode;
}

/**
 * PrivateHeaderShell (Client Component)
 *
 * The private area's header bar: AutoHideHeader driven by PrivateHeaderProvider's
 * visibility context. The solid fill and bottom rule both run edge to edge, matching
 * IndustrialLandingHeader — the bounded content (and its vertical rules) live one level
 * down, in PrivateHeaderNavScrollContainer.
 */
export function PrivateHeaderShell({ children }: PrivateHeaderShellProps) {
  const { isVisible } = usePrivateHeader();

  return (
    <AutoHideHeader isVisible={isVisible} className="border-b border-border bg-card/95 backdrop-blur-sm">
      {children}
    </AutoHideHeader>
  );
}
