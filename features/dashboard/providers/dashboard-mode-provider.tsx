'use client';

/**
 * Dashboard Mode Provider
 *
 * Shares the Selling/Buying dashboard mode between the header toggle
 * and the page content, which are siblings under the dashboard page.
 */

import { createContext, useContext, useMemo, useState } from 'react';

import type {
  DashboardMode,
  DashboardModeContextValue,
  DashboardModeProviderProps,
} from '@/features/dashboard/types/dashboard-mode';

const DashboardModeContext = createContext<DashboardModeContextValue | null>(null);

export function DashboardModeProvider({
  children,
  defaultMode = 'selling',
}: DashboardModeProviderProps) {
  const [mode, setMode] = useState<DashboardMode>(defaultMode);

  const value = useMemo<DashboardModeContextValue>(
    () => ({ mode, setMode }),
    [mode],
  );

  return (
    <DashboardModeContext.Provider value={value}>
      {children}
    </DashboardModeContext.Provider>
  );
}

export function useDashboardMode(): DashboardModeContextValue {
  const context = useContext(DashboardModeContext);
  if (!context) {
    throw new Error('useDashboardMode must be used within a DashboardModeProvider');
  }
  return context;
}
