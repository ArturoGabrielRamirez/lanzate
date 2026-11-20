import { CashMovementCategory, SupplierPaymentStatus } from '@prisma/client';

import type {
  CashShiftReceipt,
  CashShiftReceiptMethodLine,
} from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * Get Cash Shift Receipt Data
 *
 * Everything the closing ticket prints (requirements S12, spec §6.3), for a
 * shift of this store; `null` if there is none. Read-only, no lock. The
 * money of the close comes from what the close froze (`CashShift` closing
 * columns and `CashShiftMethodTotal`), never recomputed: the ticket says what
 * the close said. Who may see it (spec §7) is decided by the page, with
 * `canViewCashShiftReceipt`.
 *
 * - Methods: CASH first, then the rest in the order they were frozen.
 * - Movements: by type and category, voided ones out; the closing withdrawal
 *   is printed as "Retiro" with the close, not as a movement.
 * - Pending supplier payments: the register's, as they stand when printing.
 */
export async function getCashShiftReceiptData(shiftId: string, storeId: string): Promise<CashShiftReceipt | null> {
  const shift = await prisma.cashShift.findFirst({
    where: { id: shiftId, storeId },
    select: {
      id: true,
      registerId: true,
      openedByUserId: true,
      closedByUserId: true,
      openedAt: true,
      closedAt: true,
      closeKind: true,
      openingCountedCash: true,
      closingExpectedCash: true,
      closingCountedCash: true,
      closingDifference: true,
      closingDifferenceReason: true,
      closingWithdrawal: true,
      leftInRegister: true,
      register: { select: { name: true } },
      branch: { select: { name: true } },
      methodTotals: {
        orderBy: { id: 'asc' },
        select: {
          method: true,
          customKey: true,
          methodLabel: true,
          mpVerified: true,
          collected: true,
          refunded: true,
          expected: true,
          declared: true,
        },
      },
    },
  });
  if (!shift) return null;

  const userIds = [...new Set([shift.openedByUserId, ...(shift.closedByUserId ? [shift.closedByUserId] : [])])];

  const [movementGroups, pendingSupplierPayments, users] = await Promise.all([
    prisma.cashMovement.groupBy({
      by: ['type', 'category'],
      where: { shiftId: shift.id, voidedAt: null, category: { not: CashMovementCategory.CLOSING_WITHDRAWAL } },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.cashSupplierPayment.findMany({
      where: { registerId: shift.registerId, status: SupplierPaymentStatus.PENDING },
      orderBy: { createdAt: 'asc' },
      select: { id: true, supplierName: true, assignedAmount: true },
    }),
    prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, displayName: true, username: true, isAnonymized: true },
    }),
  ]);

  const nameById = new Map(users.map((user) => [user.id, user.isAnonymized ? null : (user.displayName ?? user.username)]));

  const methods: CashShiftReceiptMethodLine[] = shift.methodTotals
    .map((line) => ({
      method: line.method,
      customKey: line.customKey,
      methodLabel: line.methodLabel,
      mpVerified: line.mpVerified,
      collected: line.collected.toNumber(),
      refunded: line.refunded.toNumber(),
      expected: line.expected.toNumber(),
      declared: line.declared !== null ? line.declared.toNumber() : null,
    }))
    .sort((a, b) => Number(b.method === 'CASH') - Number(a.method === 'CASH'));

  return {
    shiftId: shift.id,
    openedByUserId: shift.openedByUserId,
    closedByUserId: shift.closedByUserId,
    registerName: shift.register.name,
    branchName: shift.branch.name,
    cashierName: nameById.get(shift.openedByUserId) ?? null,
    closedByName: shift.closedByUserId ? (nameById.get(shift.closedByUserId) ?? null) : null,
    openedAt: shift.openedAt,
    closedAt: shift.closedAt,
    closeKind: shift.closeKind,
    openingCountedCash: shift.openingCountedCash.toNumber(),
    methods,
    cashRefunded: methods.find((line) => line.method === 'CASH')?.refunded ?? 0,
    movements: movementGroups
      .map((group) => ({
        type: group.type,
        category: group.category,
        count: group._count._all,
        total: group._sum.amount !== null ? group._sum.amount.toNumber() : 0,
      }))
      // Incomes first, then expenses; inside each, by category name for a stable ticket
      .sort((a, b) => (a.type === b.type ? a.category.localeCompare(b.category) : a.type === 'INCOME' ? -1 : 1)),
    closingExpectedCash: shift.closingExpectedCash !== null ? shift.closingExpectedCash.toNumber() : null,
    closingCountedCash: shift.closingCountedCash !== null ? shift.closingCountedCash.toNumber() : null,
    closingDifference: shift.closingDifference !== null ? shift.closingDifference.toNumber() : null,
    closingDifferenceReason: shift.closingDifferenceReason,
    closingWithdrawal: shift.closingWithdrawal !== null ? shift.closingWithdrawal.toNumber() : null,
    leftInRegister: shift.leftInRegister !== null ? shift.leftInRegister.toNumber() : null,
    pendingSupplierPayments: pendingSupplierPayments.map((payment) => ({
      id: payment.id,
      supplierName: payment.supplierName,
      assignedAmount: payment.assignedAmount.toNumber(),
    })),
  };
}
