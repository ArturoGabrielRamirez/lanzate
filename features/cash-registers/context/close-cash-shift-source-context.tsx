'use client';

import { createContext } from 'react';

import type { CloseCashShiftSource } from '@/features/cash-registers/types/cash-registers.types';

/**
 * Close Cash Shift Source Context (stage 13)
 *
 * Someone else's shift for the close dialog, when it is opened from the
 * cash-registers screen (`CloseForeignCashShiftDialog`). Absent in the POS:
 * there the dialog reads `PosCashShiftContext` (the viewer's own shift), as
 * before. `useCloseCashShiftSource` picks whichever is mounted, this one first.
 */
export const CloseCashShiftSourceContext = createContext<CloseCashShiftSource | null>(null);
