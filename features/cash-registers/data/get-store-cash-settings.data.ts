import { CashRegisterMode, type Prisma } from '@prisma/client';

import type { StoreCashSettingsRow } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';

/**
 * Get Store Cash Settings Data
 *
 * The ONLY place the cash register mode is read (spec §4.0). Reads the
 * store's StoreCashSettings without creating it: a store that never saved
 * them gets the defaults (DISABLED, tolerance 0, blind close on, no
 * large-expense alert).
 *
 * Applies the release flag (spec §4.18): for a store outside it the mode is
 * DISABLED whatever the row says, so every cash path (POS, payments, refunds,
 * opening a shift) behaves as "Sin cajas".
 *
 * A path that CREATES something depending on the mode (opening a shift,
 * "Aportar efectivo") calls this inside its transaction, after the store lock,
 * passing its `tx`. Sales paths may read it beforehand with `prisma`.
 */
export async function getStoreCashSettingsData(
  db: Prisma.TransactionClient,
  storeId: string,
): Promise<StoreCashSettingsRow> {
  const row = await db.storeCashSettings.findUnique({
    where: { storeId },
    select: { mode: true, closeTolerance: true, blindClose: true, largeExpenseThreshold: true },
  });

  return {
    mode: isCashRegistersAvailable(storeId) ? (row?.mode ?? CashRegisterMode.DISABLED) : CashRegisterMode.DISABLED,
    closeTolerance: row ? row.closeTolerance.toNumber() : 0,
    blindClose: row?.blindClose ?? true,
    largeExpenseThreshold: row?.largeExpenseThreshold ? row.largeExpenseThreshold.toNumber() : null,
  };
}
