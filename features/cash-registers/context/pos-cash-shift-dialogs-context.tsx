'use client';

import { createContext, useCallback, useMemo, useState } from 'react';

import type {
  CashShiftPendingSupplierPaymentRow,
  PosCashShiftDialogsContextValue,
  PosCashShiftDialogsProviderProps,
} from '@/features/cash-registers/types/cash-registers.types';

import type { CashMovementType } from '@prisma/client';

const noop = () => {};

/**
 * Outside `PosCashShiftDialogsProvider` (a bar rendered on its own, as the
 * component tests do) nothing opens: the bar still renders, its click does
 * nothing.
 */
const CLOSED: PosCashShiftDialogsContextValue = {
  isPanelOpen: false,
  setPanelOpen: noop,
  isCloseDialogOpen: false,
  openCloseDialog: noop,
  closeCloseDialog: noop,
  movementDialogType: null,
  openMovementDialog: noop,
  closeMovementDialog: noop,
  supplierPaymentToPay: null,
  openPaySupplierPaymentDialog: noop,
  closePaySupplierPaymentDialog: noop,
};

export const PosCashShiftDialogsContext = createContext<PosCashShiftDialogsContextValue>(CLOSED);

/**
 * POS Cash Shift Dialogs Provider
 *
 * What opens from the shift bar (spec §6.1, stage 10): the panel, the close
 * dialog, the movement dialog and (stage 16) the pay-supplier-payment dialog. Mounted by `PosCashShiftProvider`, so the
 * whole POS reads one state; the overlays themselves are mounted once by the
 * POS page. Opening the close, the movement or the pay dialog closes the panel first:
 * a dialog inside the panel would unmount with it (refactor-log §7), and two
 * stacked modals fight over the focus.
 */
export function PosCashShiftDialogsProvider({ children }: PosCashShiftDialogsProviderProps) {
  const [isPanelOpen, setPanelOpen] = useState(false);
  const [isCloseDialogOpen, setCloseDialogOpen] = useState(false);
  const [movementDialogType, setMovementDialogType] = useState<CashMovementType | null>(null);
  const [supplierPaymentToPay, setSupplierPaymentToPay] = useState<CashShiftPendingSupplierPaymentRow | null>(null);

  const openCloseDialog = useCallback(() => {
    setPanelOpen(false);
    setCloseDialogOpen(true);
  }, []);
  const closeCloseDialog = useCallback(() => setCloseDialogOpen(false), []);

  const openMovementDialog = useCallback((type: CashMovementType) => {
    setPanelOpen(false);
    setMovementDialogType(type);
  }, []);
  const closeMovementDialog = useCallback(() => setMovementDialogType(null), []);

  const openPaySupplierPaymentDialog = useCallback((payment: CashShiftPendingSupplierPaymentRow) => {
    setPanelOpen(false);
    setSupplierPaymentToPay(payment);
  }, []);
  const closePaySupplierPaymentDialog = useCallback(() => setSupplierPaymentToPay(null), []);

  const value = useMemo<PosCashShiftDialogsContextValue>(
    () => ({
      isPanelOpen,
      setPanelOpen,
      isCloseDialogOpen,
      openCloseDialog,
      closeCloseDialog,
      movementDialogType,
      openMovementDialog,
      closeMovementDialog,
      supplierPaymentToPay,
      openPaySupplierPaymentDialog,
      closePaySupplierPaymentDialog,
    }),
    [
      isPanelOpen,
      isCloseDialogOpen,
      openCloseDialog,
      closeCloseDialog,
      movementDialogType,
      openMovementDialog,
      closeMovementDialog,
      supplierPaymentToPay,
      openPaySupplierPaymentDialog,
      closePaySupplierPaymentDialog,
    ],
  );

  return <PosCashShiftDialogsContext.Provider value={value}>{children}</PosCashShiftDialogsContext.Provider>;
}
