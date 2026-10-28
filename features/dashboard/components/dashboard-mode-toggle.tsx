'use client';

/**
 * Dashboard Mode Toggle
 *
 * Selling/Buying switch. Purely a mode selector: both options stay visible
 * and the active one is highlighted in primary.
 */

import { useTranslations } from 'next-intl';

import { DASHBOARD_MODES } from '@/features/dashboard/constants/dashboard.constants';
import { useDashboardMode } from '@/features/dashboard/providers/dashboard-mode-provider';
import type { DashboardModeToggleProps } from '@/features/dashboard/types/dashboard-mode';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';

export function DashboardModeToggle({ className }: DashboardModeToggleProps) {
  const t = useTranslations('dashboard.header.modeToggle');
  const { mode, setMode } = useDashboardMode();

  return (
    <ToggleGroup
      size="sm"
      aria-label={t('ariaLabel')}
      options={DASHBOARD_MODES.map((value) => ({ value, label: t(value) }))}
      value={mode}
      onValueChange={setMode}
      className={className}
    />
  );
}
