import { STILL_OPEN_CASH_SHIFT_WHERE } from '@/features/cash-registers/constants/cash-registers.constants';
import type { StaleCashShiftRow } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * List Stale Cash Shifts Data
 *
 * The store's shifts still open (`OPEN`, or an unclosed `CONFLICT`, stage 19) that were opened more than `staleAfterMs`
 * ago (spec §4.13, S11: `STALE_CASH_SHIFT_AFTER_MS`, 24 h), oldest first, for the card of the
 * cash-registers screen (stage 13; owner and supervisors, who are the ones
 * who can close them). Read-only, no lock. Unlike stage 15's alert, it
 * doesn't care whether the alert already went out.
 */
export async function listStaleCashShiftsData(storeId: string, staleAfterMs: number): Promise<StaleCashShiftRow[]> {
  const openedBefore = new Date(Date.now() - staleAfterMs);
  const shifts = await prisma.cashShift.findMany({
    where: { storeId, ...STILL_OPEN_CASH_SHIFT_WHERE, openedAt: { lt: openedBefore } },
    orderBy: { openedAt: 'asc' },
    select: {
      id: true,
      openedByUserId: true,
      openedAt: true,
      register: { select: { name: true } },
      branch: { select: { name: true } },
    },
  });
  if (shifts.length === 0) return [];

  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(shifts.map((shift) => shift.openedByUserId))] } },
    select: { id: true, displayName: true, username: true, isAnonymized: true },
  });
  const nameById = new Map(users.map((user) => [user.id, user.isAnonymized ? null : (user.displayName ?? user.username)]));

  return shifts.map((shift) => ({
    id: shift.id,
    registerName: shift.register.name,
    branchName: shift.branch.name,
    cashierName: nameById.get(shift.openedByUserId) ?? null,
    openedAt: shift.openedAt,
  }));
}
