/**
 * Dashboard Mode Types
 *
 * Types for the Selling/Buying dashboard mode toggle and the context
 * that shares the selected mode between the header and the page content.
 */

import type { ReactNode } from 'react';

export type DashboardMode = 'selling' | 'buying';

export interface DashboardModeContextValue {
  mode: DashboardMode;
  setMode: (mode: DashboardMode) => void;
}

export interface DashboardModeProviderProps {
  children: ReactNode;
  defaultMode?: DashboardMode;
}

export interface DashboardModeContentProps {
  sellingContent: ReactNode;
  buyingContent: ReactNode;
}

export interface DashboardModeToggleProps {
  className?: string;
}
