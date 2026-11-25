import { CLOSED_CASH_SHIFT_STATUSES } from '@/features/cash-registers/constants/cash-registers.constants';
import { getCashierNamesData } from '@/features/cash-registers/data/get-cashier-names.data';
import type { CashShiftHistoryPage, ListCashShiftsDataQuery } from '@/features/cash-registers/types/cash-registers.types';
import { computeExplainedDifference } from '@/features/cash-registers/utils/compute-explained-difference';
import { prisma } from '@/lib/prisma';

/**
 * List Cash Shifts Data
 *
 * One page of a store's closed shifts, newest close first (spec §6.3
 * "Historial de turnos"), filtered by branch, register, cashier and closing
 * instant, and by a search over the register name, the branch name and the
 * cashiers the service matched by name. Each row brings its three numbers (`computeExplainedDifference`),
 * so it reads the shift's CASH adjustments and its latest count correction.
 * Read-only, no lock. Who may read it (spec §7: supervisors) is decided by
 * the caller.
 *
 * Stage 19 correction (review 2, finding 2): a closed "choque sin conexión"
 * (`CONFLICT` with `closedAt`) is listed too, marked `isConflict`. Same
 * filter as `getBalanceShiftDifferencesData`, so the numbers match.
 */
export async function listCashShiftsData(query: ListCashShiftsDataQuery): Promise<CashShiftHistoryPage> {
  const where = {
    storeId: query.storeId,
    status: { in: CLOSED_CASH_SHIFT_STATUSES },
    ...(query.branchId ? { branchId: query.branchId } : {}),
    ...(query.registerId ? { registerId: query.registerId } : {}),
    ...(query.cashierUserId ? { openedByUserId: query.cashierUserId } : {}),
    ...(query.search
      ? {
          OR: [
            { register: { name: { contains: query.search, mode: 'insensitive' as const } } },
            { branch: { name: { contains: query.search, mode: 'insensitive' as const } } },
            ...(query.searchCashierUserIds.length > 0 ? [{ openedByUserId: { in: query.searchCashierUserIds } }] : []),
          ],
        }
      : {}),
    closedAt: {
      not: null,
      ...(query.closedFrom ? { gte: query.closedFrom } : {}),
      ...(query.closedTo ? { lte: query.closedTo } : {}),
    },
  };

  const [total, shifts] = await Promise.all([
    prisma.cashShift.count({ where }),
    prisma.cashShift.findMany({
      where,
      orderBy: [{ closedAt: 'desc' }, { id: 'desc' }],
      skip: query.skip,
      take: query.take,
      select: {
        id: true,
        status: true,
        openedByUserId: true,
        openedAt: true,
        closedAt: true,
        closeKind: true,
        closingExpectedCash: true,
        closingCountedCash: true,
        register: { select: { name: true } },
        branch: { select: { name: true } },
        adjustments: { where: { method: 'CASH' }, select: { method: true, amount: true } },
        corrections: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 1,
          select: { correctedCountedCash: true },
        },
      },
    }),
  ]);

  const nameById = await getCashierNamesData(shifts.map((shift) => shift.openedByUserId));

  return {
    total,
    rows: shifts.map((shift) => {
      const closingExpectedCash = shift.closingExpectedCash !== null ? shift.closingExpectedCash.toNumber() : null;
      const latestCorrection = shift.corrections[0] ?? null;
      return {
        id: shift.id,
        registerName: shift.register.name,
        branchName: shift.branch.name,
        cashierName: nameById.get(shift.openedByUserId) ?? null,
        openedAt: shift.openedAt,
        // The filter asks for it; the fallback only satisfies the type
        closedAt: shift.closedAt ?? shift.openedAt,
        isConflict: shift.status === 'CONFLICT',
        closeKind: shift.closeKind,
        closingExpectedCash,
        hasCorrection: latestCorrection !== null,
        difference: computeExplainedDifference({
          closingExpectedCash,
          closingCountedCash: shift.closingCountedCash !== null ? shift.closingCountedCash.toNumber() : null,
          correctedCountedCash: latestCorrection ? latestCorrection.correctedCountedCash.toNumber() : null,
          adjustments: shift.adjustments.map((adjustment) => ({ method: adjustment.method, amount: adjustment.amount.toNumber() })),
        }),
      };
    }),
  };
}
