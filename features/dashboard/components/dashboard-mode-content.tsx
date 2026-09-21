'use client';

/**
 * Dashboard Mode Content
 *
 * Renders whichever pre-rendered content (Selling or Buying) matches
 * the current dashboard mode. Both trees are rendered server-side by
 * the page and handed in as props; this component only picks one.
 */

import { useDashboardMode } from '@/features/dashboard/providers/dashboard-mode-provider';
import type { DashboardModeContentProps } from '@/features/dashboard/types';

export function DashboardModeContent({
  sellingContent,
  buyingContent,
}: DashboardModeContentProps) {
  const { mode } = useDashboardMode();

  return mode === 'selling' ? sellingContent : buyingContent;
}
