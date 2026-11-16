import type { CashShiftCloseOutcome } from '@/features/cash-registers/types/cash-registers.types';

import type { CashShiftStatus } from '@prisma/client';

/**
 * Get Cash Shift Close Outcome
 *
 * Stage 19 (spec §4.16): how a close leaves a shift that is still open, the
 * same for every path that closes one (online, from the POS queue, and
 * without a count). A `CONFLICT` shift ("choque sin conexión", P2 (a)) keeps
 * its status (what tells an unclosed one from a closed one is `closedAt`)
 * and never had the register, so the register's `lastClosedCash` stays the
 * one the normal shift leaves. Any other shift becomes `CLOSED` and sets it.
 */
export function getCashShiftCloseOutcome(shift: { status: CashShiftStatus }): CashShiftCloseOutcome {
  const isConflict = shift.status === 'CONFLICT';
  return {
    status: isConflict ? 'CONFLICT' : 'CLOSED',
    isConflict,
    setsRegisterLastClosedCash: !isConflict,
  };
}
