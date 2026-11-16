import type { CashShiftStatus } from '@prisma/client';

/**
 * Is Cash Shift Still Open
 *
 * Stage 19 (spec §4.16): an `OPEN` shift, or a `CONFLICT` one ("choque sin
 * conexión", P2 (a)) that has not been closed yet. A `CONFLICT` shift keeps
 * its status after its close, so `closedAt` tells the two apart: an unclosed
 * one still takes its device's sales, movements and close, and blocks
 * archiving the branch and closing the store like an open one (Horacio's
 * decision 2); a closed one gets late adjustments like a `CLOSED` one
 * (decision 3).
 */
export function isCashShiftStillOpen(shift: { status: CashShiftStatus; closedAt?: Date | null }): boolean {
  if (shift.status === 'OPEN') return true;
  return shift.status === 'CONFLICT' && !shift.closedAt;
}

/** The opposite for a shift that exists: `CLOSED`, or a `CONFLICT` one already closed. */
export function isCashShiftClosed(shift: { status: CashShiftStatus; closedAt?: Date | null }): boolean {
  return !isCashShiftStillOpen(shift);
}
