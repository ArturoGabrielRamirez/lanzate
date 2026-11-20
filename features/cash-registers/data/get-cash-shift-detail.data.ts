import type {
  CashShiftDetail,
  CashShiftReceiptMethodLine,
} from '@/features/cash-registers/types/cash-registers.types';
import { computeExplainedDifference } from '@/features/cash-registers/utils/compute-explained-difference';
import { prisma } from '@/lib/prisma';

const toNumber = (value: { toNumber(): number } | null): number | null => (value !== null ? value.toNumber() : null);

/**
 * Get Cash Shift Detail Data
 *
 * Everything the shift detail shows (spec §6.3), for a shift of this store;
 * `null` if there is none. Read-only, no lock. What the close froze
 * (`CashShift` closing columns, `CashShiftMethodTotal`) is read as is, never
 * recomputed. Who may see it, and what of it, is decided by
 * `getCashShiftDetailService`.
 *
 * - Movements of the shift: newest first, voided ones included (struck through).
 * - Between-shifts movements (§4.17): the register's movements without a
 *   shift between the previous shift's close (or the beginning) and this
 *   shift's opening — what explains "En el cierre anterior quedaron $X".
 * - Adjustments and corrections: oldest first.
 * - Payments: every payment linked to the shift, with its order's number.
 */
export async function getCashShiftDetailData(shiftId: string, storeId: string): Promise<CashShiftDetail | null> {
  const shift = await prisma.cashShift.findFirst({
    where: { id: shiftId, storeId },
    select: {
      id: true,
      status: true,
      registerId: true,
      previousShiftId: true,
      openedByUserId: true,
      openedAt: true,
      openingExpectedCash: true,
      openingCountedCash: true,
      openingDifferenceReason: true,
      revealedCountedCash: true,
      closedAt: true,
      closedByUserId: true,
      closeKind: true,
      closingExpectedCash: true,
      closingCountedCash: true,
      closingDifferenceReason: true,
      closingWithdrawal: true,
      leftInRegister: true,
      register: { select: { name: true } },
      branch: { select: { name: true } },
      methodTotals: {
        orderBy: { id: 'asc' },
        select: { method: true, customKey: true, methodLabel: true, mpVerified: true, collected: true, refunded: true, expected: true, declared: true },
      },
      movements: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          type: true,
          category: true,
          amount: true,
          reason: true,
          createdAt: true,
          createdByUserId: true,
          voidedAt: true,
          supplierName: true,
          recordedAfterReveal: true,
          voidReason: true,
        },
      },
      adjustments: {
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          groupId: true,
          kind: true,
          method: true,
          customKey: true,
          methodLabel: true,
          amount: true,
          orderId: true,
          cashMovementId: true,
          reason: true,
          actorUserId: true,
          createdAt: true,
        },
      },
      corrections: {
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: { id: true, previousCountedCash: true, correctedCountedCash: true, reason: true, correctedByUserId: true, createdAt: true },
      },
      payments: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          orderId: true,
          method: true,
          customKey: true,
          methodLabel: true,
          amount: true,
          status: true,
          paidAt: true,
          order: { select: { saleNumber: true } },
        },
      },
    },
  });
  if (!shift) return null;

  // The previous shift's close bounds the between-shifts window (null: this is the register's first shift)
  const previousClosedAt = shift.previousShiftId
    ? ((await prisma.cashShift.findUnique({ where: { id: shift.previousShiftId }, select: { closedAt: true } }))?.closedAt ?? null)
    : null;

  const adjustmentOrderIds = [...new Set(shift.adjustments.flatMap((adjustment) => (adjustment.orderId ? [adjustment.orderId] : [])))];

  const [betweenShiftMovements, adjustmentOrders] = await Promise.all([
    prisma.cashMovement.findMany({
      where: {
        registerId: shift.registerId,
        shiftId: null,
        createdAt: { ...(previousClosedAt ? { gte: previousClosedAt } : {}), lte: shift.openedAt },
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true, type: true, category: true, amount: true, reason: true, createdAt: true, createdByUserId: true },
    }),
    adjustmentOrderIds.length > 0
      ? prisma.order.findMany({ where: { id: { in: adjustmentOrderIds } }, select: { id: true, saleNumber: true } })
      : Promise.resolve([]),
  ]);

  const userIds = [
    ...new Set(
      [
        shift.openedByUserId,
        shift.closedByUserId,
        ...shift.adjustments.map((adjustment) => adjustment.actorUserId),
        ...shift.corrections.map((correction) => correction.correctedByUserId),
        ...betweenShiftMovements.map((movement) => movement.createdByUserId),
      ].filter((id): id is string => !!id),
    ),
  ];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, displayName: true, username: true, isAnonymized: true },
  });
  const nameById = new Map(users.map((user) => [user.id, user.isAnonymized ? null : (user.displayName ?? user.username)]));
  const nameOf = (id: string | null) => (id ? (nameById.get(id) ?? null) : null);
  const saleNumberByOrderId = new Map(adjustmentOrders.map((order) => [order.id, order.saleNumber]));

  const methodTotals: CashShiftReceiptMethodLine[] = shift.methodTotals
    .map((line) => ({
      method: line.method,
      customKey: line.customKey,
      methodLabel: line.methodLabel,
      mpVerified: line.mpVerified,
      collected: line.collected.toNumber(),
      refunded: line.refunded.toNumber(),
      expected: line.expected.toNumber(),
      declared: toNumber(line.declared),
    }))
    .sort((a, b) => Number(b.method === 'CASH') - Number(a.method === 'CASH'));

  const adjustments = shift.adjustments.map((adjustment) => ({
    id: adjustment.id,
    groupId: adjustment.groupId,
    kind: adjustment.kind,
    method: adjustment.method,
    customKey: adjustment.customKey,
    methodLabel: adjustment.methodLabel,
    amount: adjustment.amount.toNumber(),
    orderId: adjustment.orderId,
    orderSaleNumber: adjustment.orderId ? (saleNumberByOrderId.get(adjustment.orderId) ?? null) : null,
    cashMovementId: adjustment.cashMovementId,
    reason: adjustment.reason,
    actorName: nameOf(adjustment.actorUserId),
    createdAt: adjustment.createdAt,
  }));

  const corrections = shift.corrections.map((correction) => ({
    id: correction.id,
    previousCountedCash: toNumber(correction.previousCountedCash),
    correctedCountedCash: correction.correctedCountedCash.toNumber(),
    reason: correction.reason,
    correctedByName: nameOf(correction.correctedByUserId),
    createdAt: correction.createdAt,
  }));

  const closingExpectedCash = toNumber(shift.closingExpectedCash);
  const closingCountedCash = toNumber(shift.closingCountedCash);
  const latestCorrection = corrections.at(-1) ?? null;

  return {
    shiftId: shift.id,
    status: shift.status,
    registerName: shift.register.name,
    branchName: shift.branch.name,
    openedByUserId: shift.openedByUserId,
    cashierName: nameOf(shift.openedByUserId),
    openedAt: shift.openedAt,
    openingExpectedCash: shift.openingExpectedCash.toNumber(),
    openingCountedCash: shift.openingCountedCash.toNumber(),
    openingDifferenceReason: shift.openingDifferenceReason,
    closedAt: shift.closedAt,
    closedByUserId: shift.closedByUserId,
    closedByName: nameOf(shift.closedByUserId),
    closeKind: shift.closeKind,
    closingExpectedCash,
    closingCountedCash,
    closingDifferenceReason: shift.closingDifferenceReason,
    closingWithdrawal: toNumber(shift.closingWithdrawal),
    leftInRegister: toNumber(shift.leftInRegister),
    revealedCountedCash: toNumber(shift.revealedCountedCash),
    methodTotals,
    movements: shift.movements.map((movement) => ({
      id: movement.id,
      type: movement.type,
      category: movement.category,
      amount: movement.amount.toNumber(),
      reason: movement.reason,
      createdAt: movement.createdAt,
      createdByUserId: movement.createdByUserId,
      voidedAt: movement.voidedAt,
      supplierName: movement.supplierName,
      recordedAfterReveal: movement.recordedAfterReveal,
      voidReason: movement.voidReason,
    })),
    betweenShiftMovements: betweenShiftMovements.map((movement) => ({
      id: movement.id,
      type: movement.type,
      category: movement.category,
      amount: movement.amount.toNumber(),
      reason: movement.reason,
      createdAt: movement.createdAt,
      createdByName: nameOf(movement.createdByUserId),
    })),
    adjustments,
    corrections,
    payments: shift.payments.map((payment) => ({
      id: payment.id,
      orderId: payment.orderId,
      orderSaleNumber: payment.order.saleNumber,
      method: payment.method,
      customKey: payment.customKey,
      methodLabel: payment.methodLabel,
      amount: payment.amount.toNumber(),
      status: payment.status,
      paidAt: payment.paidAt,
    })),
    difference: computeExplainedDifference({
      closingExpectedCash,
      closingCountedCash,
      correctedCountedCash: latestCorrection ? latestCorrection.correctedCountedCash : null,
      adjustments: adjustments.map((adjustment) => ({ method: adjustment.method, amount: adjustment.amount })),
    }),
  };
}
