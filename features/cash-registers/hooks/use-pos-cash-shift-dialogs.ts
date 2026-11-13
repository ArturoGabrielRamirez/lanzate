'use client';

import { useContext } from 'react';

import { PosCashShiftDialogsContext } from '@/features/cash-registers/context/pos-cash-shift-dialogs-context';
import type { PosCashShiftDialogsContextValue } from '@/features/cash-registers/types/cash-registers.types';

/** The POS shift panel, close and movement dialogs (stage 10). Outside the provider, nothing opens. */
export function usePosCashShiftDialogs(): PosCashShiftDialogsContextValue {
  return useContext(PosCashShiftDialogsContext);
}
