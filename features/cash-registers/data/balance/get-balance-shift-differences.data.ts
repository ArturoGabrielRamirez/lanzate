import { CLOSED_CASH_SHIFT_STATUSES } from '@/features/cash-registers/constants/cash-registers.constants';
import { getCashierNamesData } from '@/features/cash-registers/data/get-cashier-names.data';
import type { BalanceDataQuery, BalanceShiftDifferenceRow } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * Get Balance Shift Differences Data
 *
 * The store's shifts closed in the period (spec §4.14 "diferencias por día de
 * cierre, sucursal, caja y cajero"; requirements §12: "las diferencias, en el
 * día del cierre"), filtered by branch, register and cashier, with what their
 * three numbers need: the close's expected and count, every CASH adjustment
 * (whenever it was written: it explains that close), the latest count
 * correction and how many there were. Same reading as the shift history
 * (`listCashShiftsData`), so the numbers match: stage 19 (review 2, finding
 * 2) counts a closed "choque sin conexión" (`CONFLICT` with `closedAt`) too.
 *
 * Read-only, no lock.
 */
export async function getBalanceShiftDifferencesData(query: BalanceDataQuery): Promise<BalanceShiftDifferenceRow[]> {
  const shifts = await prisma.cashShift.findMany({
    where: {
      storeId: query.storeId,
      status: { in: CLOSED_CASH_SHIFT_STATUSES },
      closedAt: { not: null, gte: query.from, lte: query.to },
      ...(query.branchId ? { branchId: query.branchId } : {}),
      ...(query.registerId ? { registerId: query.registerId } : {}),
      ...(query.cashierUserId ? { openedByUserId: query.cashierUserId } : {}),
    },
    select: {
      id: true,
      closedAt: true,
      openedAt: true,
      branchId: true,
      registerId: true,
      openedByUserId: true,
      closingExpectedCash: true,
      closingCountedCash: true,
      branch: { select: { name: true } },
      register: { select: { name: true } },
      adjustments: { where: { method: 'CASH' }, select: { method: true, amount: true } },
      corrections: {
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { correctedCountedCash: true },
      },
    },
  });

  const nameById = await getCashierNamesData(shifts.map((shift) => shift.openedByUserId));

  return shifts.map((shift) => ({
    shiftId: shift.id,
    // The filter asks for it; the fallback only satisfies the type
    closedAt: shift.closedAt ?? shift.openedAt,
    branchId: shift.branchId,
    branchName: shift.branch.name,
    registerId: shift.registerId,
    registerName: shift.register.name,
    cashierUserId: shift.openedByUserId,
    cashierName: nameById.get(shift.openedByUserId) ?? null,
    closingExpectedCash: shift.closingExpectedCash !== null ? shift.closingExpectedCash.toNumber() : null,
    closingCountedCash: shift.closingCountedCash !== null ? shift.closingCountedCash.toNumber() : null,
    correctedCountedCash: shift.corrections[0] ? shift.corrections[0].correctedCountedCash.toNumber() : null,
    correctionsCount: shift.corrections.length,
    adjustments: shift.adjustments.map((adjustment) => ({ method: adjustment.method, amount: adjustment.amount.toNumber() })),
  }));
}
