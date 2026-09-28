'use client';

/**
 * Dashboard Mode Toggle
 *
 * Selling/Buying pill switch. Purely a mode selector — the active
 * option is highlighted in primary, everything else stays muted.
 */

import { useTranslations } from 'next-intl';

import { useDashboardMode } from '@/features/dashboard/providers/dashboard-mode-provider';
import type { DashboardMode } from '@/features/dashboard/types';
import { Badge } from '@/features/global/components/badge/badge';

const DASHBOARD_MODES: DashboardMode[] = ['selling', 'buying'];

export function DashboardModeToggle() {
  const t = useTranslations('dashboard.header.modeToggle');
  const { mode, setMode } = useDashboardMode();

  return (
    <div className="flex items-center gap-2 relative right-0 -top-1 ml-10">
      {DASHBOARD_MODES.map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => setMode(value)}
          className="appearance-none bg-transparent p-0 cursor-pointer"
        >
          <Badge variant={mode === value ? 'default' : 'muted'}>
            {t(value)}
          </Badge>
        </button>
      ))}
    </div>
  );
}
