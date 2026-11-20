import { getCashierNamesData } from '@/features/cash-registers/data/get-cashier-names.data';
import type { StaleCashShiftRow } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * List Unclosed Conflict Cash Shifts Data
 *
 * Stage 19 (spec §4.16, Horacio's decision (a)): the store's `CONFLICT`
 * shifts ("choque sin conexión", P2 (a)) not closed yet, oldest first, for
 * their own card on the cash-registers screen (owner and supervisors, who
 * can close them from there). A register can have one normal shift and one
 * or more of these at once, so they are not part of the register rows.
 * Read-only, no lock.
 */
export async function listUnclosedConflictCashShiftsData(storeId: string): Promise<StaleCashShiftRow[]> {
  const shifts = await prisma.cashShift.findMany({
    where: { storeId, status: 'CONFLICT', closedAt: null },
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

  const nameById = await getCashierNamesData(shifts.map((shift) => shift.openedByUserId));

  return shifts.map((shift) => ({
    id: shift.id,
    registerName: shift.register.name,
    branchName: shift.branch.name,
    cashierName: nameById.get(shift.openedByUserId) ?? null,
    openedAt: shift.openedAt,
  }));
}
