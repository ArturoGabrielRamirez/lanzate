'use client';

import { useTranslations } from 'next-intl';
import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { PosCashShiftDialogsProvider } from '@/features/cash-registers/context/pos-cash-shift-dialogs-context';
import { useMyCashShift } from '@/features/cash-registers/hooks/use-my-cash-shift';
import type {
  GetMyCashShiftResult,
  PosCashShiftContextValue,
  PosCashShiftProviderProps,
} from '@/features/cash-registers/types/cash-registers.types';
import { isCashShiftSaleBlocked } from '@/features/cash-registers/utils/is-cash-shift-sale-blocked';
import { isCashShiftSaleGatePending } from '@/features/cash-registers/utils/is-cash-shift-sale-gate-pending';
import { readRememberedPosCashMode, rememberPosCashMode } from '@/features/cash-registers/utils/pos-cash-mode-memory';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { POS_CASH_SHIFT_OPERATION_SYNCED_EVENT } from '@/features/sales/constants/offline-queue';
import type { CashShiftOperationSyncedDetail } from '@/features/sales/types/offline-queue.types';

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
export function PosCashShiftProvider({ storeId, seed, children }: PosCashShiftProviderProps) {
  const t = useTranslations('store.cashRegisters.requiredState');
  const tOffline = useTranslations('store.cashRegisters.offline');
  // Review 2, finding 1: the device-local shift was closed on the server
  // (a supervisor from the cash-registers screen, or the automatic close):
  // the POS dropped it and asks for a register again
  const onLocalShiftClosed = useCallback(() => {
    toast.warning(tOffline('localShiftClosed'));
  }, [tOffline]);
  const { status, data, refresh, setLocalShift } = useMyCashShift(storeId, { onLocalShiftClosed, seed });
  const [isOpenDialogOpen, setOpenDialogOpen] = useState(false);

  // The last mode seen for this store (stage 20 manual test): read when the
  // store changes — the store comes from the selector, so this never runs on
  // the server — and kept up to date with every answer
  const rememberedMode = useMemo(() => readRememberedPosCashMode(storeId), [storeId]);
  const answeredMode = data?.settings.mode ?? null;
  useEffect(() => {
    if (storeId && answeredMode) rememberPosCashMode(storeId, answeredMode);
  }, [storeId, answeredMode]);

  // Stage 19 (spec §4.16): what the queue says about a shift opened on this
  // device without connection. Recorded as a normal open shift: the
  // device-local copy goes away and the server's comes in. Recorded as
  // CONFLICT: it stays on the device (its sales, movements and close keep
  // going through the queue to that shift, P2 (a)). Not applied ("Sin
  // cajas" when it arrived) or removed from the queue: it goes away.
  // Stage 19 correction: a queued close that found its shift already closed
  // by someone else says which count was not recorded; the close itself
  // stays in the queue in review, with that text, until the cashier removes
  // it (review 2, finding 4, option (b)). A close removed from the queue
  // reloads, so the shift shows again (the POS hid it while its close was
  // queued).
  const localShiftRef = useRef(data?.shift?.clientReferenceId ? data.shift : null);
  useEffect(() => {
    localShiftRef.current = data?.shift?.clientReferenceId ? data.shift : null;
  });
  useEffect(() => {
    const handleSynced = (event: Event) => {
      const { operation, result } = (event as CustomEvent<CashShiftOperationSyncedDetail>).detail;
      if (operation.kind === 'close') {
        if (result.applied && result.closedElsewhere) {
          toast.warning(
            tOffline('closeSuperseded', {
              counted: formatCurrency(operation.countedCash),
              withdrawal: formatCurrency(operation.withdrawal),
            }),
          );
        }
        if (!result.applied) void refresh();
        return;
      }
      const local = localShiftRef.current;
      if (operation.kind !== 'open' || !local || operation.clientReferenceId !== local.clientReferenceId) return;
      if (result.applied && result.conflict) {
        setLocalShift?.({ ...local, offlineConflict: true });
        toast.warning(tOffline('openConflict'));
        return;
      }
      setLocalShift?.(null);
      if (!result.applied) toast.info(tOffline('openNotApplied'));
      void refresh();
    };
    window.addEventListener(POS_CASH_SHIFT_OPERATION_SYNCED_EVENT, handleSynced);
    return () => window.removeEventListener(POS_CASH_SHIFT_OPERATION_SYNCED_EVENT, handleSynced);
  }, [refresh, setLocalShift, tOffline]);

  // Without "Operar caja" the dialog could only fail (the server rejects the
  // register list): say why instead. With no answer known at all (the first
  // load and the reload both failed) nothing is said: the permission is
  // unknown, and the server's own toast already told what happened.
  const requestOpenDialog = useCallback((fresh?: GetMyCashShiftResult | null) => {
    const current = fresh ?? data;
    if (!current) return;
    if (current.canOperate) {
      setOpenDialogOpen(true);
      return;
    }
    toast.error(t('noPermission'));
  }, [data, t]);

  const value = useMemo<PosCashShiftContextValue>(() => {
    const mode = data?.settings.mode ?? null;
    const shift = mode && mode !== 'DISABLED' ? (data?.shift ?? null) : null;
    // A device-local shift (stage 19) has no server id: the sale carries its reference
    const clientReferenceId = shift?.clientReferenceId ?? null;
    return {
      status,
      data,
      refresh,
      setLocalShift,
      mode,
      shift,
      cashShiftId: clientReferenceId ? null : (shift?.shiftId ?? null),
      cashShiftClientReferenceId: clientReferenceId,
      isSaleBlocked: isCashShiftSaleBlocked(data),
      isSaleGatePending: isCashShiftSaleGatePending(status, rememberedMode),
      isOpenDialogOpen,
      setOpenDialogOpen,
      requestOpenDialog,
    };
  }, [status, data, refresh, setLocalShift, isOpenDialogOpen, requestOpenDialog, rememberedMode]);

  return (
    <PosCashShiftContext.Provider value={value}>
      <PosCashShiftDialogsProvider>{children}</PosCashShiftDialogsProvider>
    </PosCashShiftContext.Provider>
  );
}
