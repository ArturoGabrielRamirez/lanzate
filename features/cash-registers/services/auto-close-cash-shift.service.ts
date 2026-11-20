import { lockCashRegisterData } from '@/features/cash-registers/data/cash-locks.data';
import {
  closeCashShiftWithoutCountData,
  createCashShiftMethodTotalsData,
  getCashShiftRegisterIdData,
  lockCashShiftToCloseData,
  updateRegisterLastClosedCashData,
} from '@/features/cash-registers/data/close-cash-shift.data';
import { getShiftMoneyLinesData } from '@/features/cash-registers/data/get-shift-money-lines.data';
import type { AutoCloseCashShiftResult } from '@/features/cash-registers/types/cash-registers.types';
import { buildCashShiftMethodTotals } from '@/features/cash-registers/utils/build-cash-shift-method-totals';
import { computeShiftExpected } from '@/features/cash-registers/utils/compute-shift-expected';
import { getCashShiftCloseOutcome } from '@/features/cash-registers/utils/get-cash-shift-close-outcome';
import { isCashShiftStillOpen } from '@/features/cash-registers/utils/is-cash-shift-still-open';

import type { CashShiftCloseKind, Prisma } from '@prisma/client';

/**
 * Auto Close Cash Shift Service
 *
 * Spec §4.5 "Cerrar sin conteo", called by the lifecycle paths of §4.12
 * (employee removed, "Operar caja" taken away, store force-closed — stages
 * 14a/14b). No action of its own: the caller already holds the store (and,
 * for removals, the employee row) under its own lock, before this runs.
 *
 * Lock order (§4.0, "igual que cerrar, sin el egreso"): register NO KEY
 * UPDATE → shift NO KEY UPDATE, re-reading the status after the wait — if
 * someone else already closed it (a supervisor, in the race the shift's own
 * lock serializes), this is a no-op. Otherwise: the same frozen per-method
 * totals a counted close writes, with every `declared` null (nobody
 * counted), no closing-withdrawal movement, and `lastClosedCash` set to the
 * expected itself.
 *
 * @returns `null` if the shift was no longer open (stage 19: `OPEN`, or an
 *   unclosed `CONFLICT`) — nothing was done.
 */
export async function autoCloseCashShiftService(
  tx: Prisma.TransactionClient,
  shiftId: string,
  closeKind: CashShiftCloseKind,
): Promise<AutoCloseCashShiftResult | null> {
  const registerId = await getCashShiftRegisterIdData(tx, shiftId);
  if (!registerId) return null;

  await lockCashRegisterData(tx, registerId, 'NO KEY UPDATE');

  const shift = await lockCashShiftToCloseData(tx, shiftId);
  if (!shift || !isCashShiftStillOpen(shift)) return null;
  // Stage 19: an unclosed `CONFLICT` shift is closed too (the abandoned-store
  // cron, Horacio's decision 2), keeping its status (`getCashShiftCloseOutcome`).
  const outcome = getCashShiftCloseOutcome(shift);

  const moneyLines = await getShiftMoneyLinesData(shiftId, shift.openingCountedCash);
  const expected = computeShiftExpected(moneyLines);

  const totals = buildCashShiftMethodTotals(moneyLines, expected, null);
  await createCashShiftMethodTotalsData(tx, shiftId, totals);

  await closeCashShiftWithoutCountData(tx, shiftId, {
    closeKind,
    closingExpectedCash: expected.cash,
    status: outcome.status,
  });
  if (outcome.setsRegisterLastClosedCash) await updateRegisterLastClosedCashData(tx, registerId, expected.cash);

  return { shiftId, closingExpectedCash: expected.cash, closeKind };
}
