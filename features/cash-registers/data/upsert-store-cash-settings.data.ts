import { STILL_OPEN_CASH_SHIFT_WHERE } from '@/features/cash-registers/constants/cash-registers.constants';
import type { StoreCashSettingsRow, UpdateStoreCashSettingsInput } from '@/features/cash-registers/types/cash-registers.types';

import type { Prisma } from '@prisma/client';

/**
 * Upsert Store Cash Settings Data
 *
 * Writes `StoreCashSettings` (spec §4.1). Takes NO lock: the caller already
 * holds the store lock the settings path needs before writing
 * (`lockStoreForCashSettingsData`, `FOR UPDATE` or `FOR NO KEY UPDATE`
 * depending on the move to `DISABLED`).
 */
export async function upsertStoreCashSettingsData(
  tx: Prisma.TransactionClient,
  input: UpdateStoreCashSettingsInput,
): Promise<StoreCashSettingsRow> {
  const row = await tx.storeCashSettings.upsert({
    where: { storeId: input.storeId },
    create: {
      storeId: input.storeId,
      mode: input.mode,
      closeTolerance: input.closeTolerance,
      blindClose: input.blindClose,
      largeExpenseThreshold: input.largeExpenseThreshold,
    },
    update: {
      mode: input.mode,
      closeTolerance: input.closeTolerance,
      blindClose: input.blindClose,
      largeExpenseThreshold: input.largeExpenseThreshold,
    },
    select: { mode: true, closeTolerance: true, blindClose: true, largeExpenseThreshold: true },
  });

  return {
    mode: row.mode,
    closeTolerance: row.closeTolerance.toNumber(),
    blindClose: row.blindClose,
    largeExpenseThreshold: row.largeExpenseThreshold ? row.largeExpenseThreshold.toNumber() : null,
  };
}

/**
 * How many still-open shifts this store has (spec §4.1 "Pasar a DISABLED con
 * turnos OPEN", S6): `OPEN`, or an unclosed `CONFLICT` (stage 19,
 * `STILL_OPEN_CASH_SHIFT_WHERE`) — its sales would go "sin caja" while it
 * stays open.
 */
export async function countOpenCashShiftsForStoreData(tx: Prisma.TransactionClient, storeId: string): Promise<number> {
  return tx.cashShift.count({ where: { storeId, ...STILL_OPEN_CASH_SHIFT_WHERE } });
}
