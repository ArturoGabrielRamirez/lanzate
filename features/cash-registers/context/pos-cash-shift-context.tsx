'use client';

import { useTranslations } from 'next-intl';
import { createContext, useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { useMyCashShift } from '@/features/cash-registers/hooks/use-my-cash-shift';
import type {
  GetMyCashShiftResult,
  PosCashShiftContextValue,
  PosCashShiftProviderProps,
} from '@/features/cash-registers/types/cash-registers.types';
import { isCashShiftSaleBlocked } from '@/features/cash-registers/utils/is-cash-shift-sale-blocked';

export const PosCashShiftContext = createContext<PosCashShiftContextValue | null>(null);

/**
 * POS Cash Shift Provider
 *
 * Holds the POS's cash shift once for the whole screen (spec §6.1, stage 9):
 * the bar, the open-shift dialog, the "abrí una caja" state, the branch
 * selector and the checkout all read it from here. The branch selector and
 * the sale number remount when the POS switches between the blueprint bar and
 * `PosHeader` (fullscreen, phone); the shift must survive that without a
 * second request.
 */
export function PosCashShiftProvider({ storeId, children }: PosCashShiftProviderProps) {
  const t = useTranslations('store.cashRegisters.requiredState');
  const { status, data, refresh } = useMyCashShift(storeId);
  const [isOpenDialogOpen, setOpenDialogOpen] = useState(false);

  // Without "Operar caja" the dialog could only fail (the server rejects the
  // register list): say why instead
  const requestOpenDialog = useCallback((fresh?: GetMyCashShiftResult | null) => {
    const current = fresh ?? data;
    if (current?.canOperate) {
      setOpenDialogOpen(true);
      return;
    }
    toast.error(t('noPermission'));
  }, [data, t]);

  const value = useMemo<PosCashShiftContextValue>(() => {
    const mode = data?.settings.mode ?? null;
    const shift = mode && mode !== 'DISABLED' ? (data?.shift ?? null) : null;
    return {
      status,
      data,
      refresh,
      mode,
      shift,
      cashShiftId: shift?.shiftId ?? null,
      isSaleBlocked: isCashShiftSaleBlocked(data),
      isOpenDialogOpen,
      setOpenDialogOpen,
      requestOpenDialog,
    };
  }, [status, data, refresh, isOpenDialogOpen, requestOpenDialog]);

  return <PosCashShiftContext.Provider value={value}>{children}</PosCashShiftContext.Provider>;
}
