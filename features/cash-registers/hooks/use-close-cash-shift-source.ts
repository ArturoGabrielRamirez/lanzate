'use client';

import { useContext } from 'react';

import { CloseCashShiftSourceContext } from '@/features/cash-registers/context/close-cash-shift-source-context';
import { PosCashShiftContext } from '@/features/cash-registers/context/pos-cash-shift-context';
import type { CloseCashShiftSource } from '@/features/cash-registers/types/cash-registers.types';

/**
 * Use Close Cash Shift Source
 *
 * The shift the close dialog closes (stage 13): someone else's, from
 * `CloseCashShiftSourceContext` on the cash-registers screen, or the viewer's
 * own, from `PosCashShiftContext` in the POS. Both contexts are read on every
 * render (hooks can't be conditional); the screen's one wins when mounted.
 */
export function useCloseCashShiftSource(): CloseCashShiftSource {
  const source = useContext(CloseCashShiftSourceContext);
  const pos = useContext(PosCashShiftContext);
  if (source) return source;
  if (pos) return { data: pos.data, shift: pos.shift, refresh: pos.refresh, isPos: true, setLocalShift: pos.setLocalShift };
  throw new Error('useCloseCashShiftSource must be used within CloseCashShiftSourceContext or PosCashShiftProvider');
}
