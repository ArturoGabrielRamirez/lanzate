import { STILL_OPEN_CASH_SHIFT_WHERE } from '@/features/cash-registers/constants/cash-registers.constants';
import type { StaleCashShiftCandidate } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * Still-open shifts (`OPEN`, or an unclosed `CONFLICT`, stage 19) opened before `openedBefore` whose "open for too long" alert has
 * not gone out (`stale_alerted_at IS NULL`), oldest first (spec §4.13, S11).
 * Read-only: nothing is claimed here.
 */
export async function listUnalertedStaleCashShiftsData(openedBefore: Date): Promise<StaleCashShiftCandidate[]> {
  return prisma.cashShift.findMany({
    where: { ...STILL_OPEN_CASH_SHIFT_WHERE, openedAt: { lt: openedBefore }, staleAlertedAt: null },
    orderBy: { openedAt: 'asc' },
    select: { id: true, storeId: true },
  });
}

/**
 * Marks a shift's stale alert as sent. The `WHERE` repeats the conditions, so
 * two runs of the cron at once cannot both win: only the call that writes the
 * row gets `true`, and only it sends the alert (once per shift). A shift
 * closed in between is not claimed.
 */
export async function claimStaleCashShiftAlertData(shiftId: string, openedBefore: Date, now: Date): Promise<boolean> {
  const { count } = await prisma.cashShift.updateMany({
    where: { id: shiftId, ...STILL_OPEN_CASH_SHIFT_WHERE, openedAt: { lt: openedBefore }, staleAlertedAt: null },
    data: { staleAlertedAt: now },
  });
  return count === 1;
}
