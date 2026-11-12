'use client';

import { useContext } from 'react';

import { PosCashShiftContext } from '@/features/cash-registers/context/pos-cash-shift-context';
import type { PosCashShiftContextValue } from '@/features/cash-registers/types/cash-registers.types';

export function usePosCashShift(): PosCashShiftContextValue {
  const ctx = useContext(PosCashShiftContext);
  if (!ctx) {
    throw new Error('usePosCashShift must be used within PosCashShiftProvider');
  }
  return ctx;
}
