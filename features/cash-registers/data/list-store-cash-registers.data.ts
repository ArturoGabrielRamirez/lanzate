import { AccountType } from '@prisma/client';

import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import type {
  CashRegisterSummaryRow,
  CashShiftPendingSupplierPaymentRow,
  PlanLimitedRegister,
} from '@/features/cash-registers/types/cash-registers.types';
import { blockedRegistersByPlan } from '@/features/cash-registers/utils/blocked-registers-by-plan';
import { getCashRegistersPerBranchLimit } from '@/features/subscriptions/config/accountLimits.utils';
import { prisma } from '@/lib/prisma';

/**
 * List Store Cash Registers Data
 *
 * Every active register of every active branch of a store, with its status
 * (spec §4.2 "Listar", for `operations/cash-registers`, stage 6): `FREE`,
 * `IN_USE` or `PLAN_BLOCKED` (`blockedRegistersByPlan`, which groups by
 * branch on its own — no need to split the query per branch here).
 *
 * Read-only, no lock. The caller groups "por sucursal" for display; this
 * returns a flat list with each row's `branchId` and `branchName`.
 *
 * Each row also carries `lastShiftOpenedAt`: the latest `openedAt` of any of
 * its shifts, open or closed (`null` if it never had one), read for every
 * register at once with a single `groupBy`.
 *
 * `viewerIsSupervisor` applies the blind-close rule (hallazgo-free reading of
 * §4.2): under a blind close, an `IN_USE` register's `lastClosedCash` is
 * withheld from a viewer who isn't the owner or a supervisor (a
 * `can_manage_branches` employee who doesn't supervise sees only "en uso").
 */
export async function listStoreCashRegistersData(storeId: string, viewerIsSupervisor: boolean): Promise<CashRegisterSummaryRow[]> {
  const store = await prisma.store.findUnique({ where: { id: storeId }, select: { ownerId: true } });
  if (!store) return [];

  const settings = await getStoreCashSettingsData(prisma, storeId);

  const subscription = await prisma.subscription.findUnique({ where: { userId: store.ownerId }, select: { accountType: true } });
  const accountType = subscription?.accountType ?? AccountType.FREE;
  const limit = getCashRegistersPerBranchLimit(accountType);

  const registers = await prisma.cashRegister.findMany({
    where: { storeId, deletedAt: null, branch: { deletedAt: null } },
    select: {
      id: true,
      name: true,
      branchId: true,
      branch: { select: { name: true } },
      lastClosedCash: true,
      createdAt: true,
      shifts: { where: { status: 'OPEN' }, select: { id: true, openedByUserId: true, openedAt: true }, take: 1 },
    },
    orderBy: [{ branchId: 'asc' }, { createdAt: 'asc' }],
  });

  const forPlanCheck: PlanLimitedRegister[] = registers.map((register) => ({
    id: register.id,
    branchId: register.branchId,
    createdAt: register.createdAt,
  }));
  const blocked = blockedRegistersByPlan(forPlanCheck, limit);

  // One query for the whole store: the latest opening of each register (open or closed shifts)
  const lastOpenings = await prisma.cashShift.groupBy({
    by: ['registerId'],
    where: { registerId: { in: registers.map((register) => register.id) } },
    _max: { openedAt: true },
  });
  const lastShiftOpenedAtByRegister = new Map(lastOpenings.map((group) => [group.registerId, group._max.openedAt]));

  // Stage 16 (spec §4.8): one query for the whole store, only for who supervises
  const pendingPayments = viewerIsSupervisor
    ? await prisma.cashSupplierPayment.findMany({
        where: { storeId, status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        select: { id: true, registerId: true, supplierName: true, assignedAmount: true, note: true, createdAt: true },
      })
    : [];
  const pendingByRegister = new Map<string, CashShiftPendingSupplierPaymentRow[]>();
  for (const payment of pendingPayments) {
    const row: CashShiftPendingSupplierPaymentRow = {
      id: payment.id,
      supplierName: payment.supplierName,
      assignedAmount: payment.assignedAmount.toNumber(),
      note: payment.note,
      createdAt: payment.createdAt,
    };
    pendingByRegister.set(payment.registerId, [...(pendingByRegister.get(payment.registerId) ?? []), row]);
  }

  return registers.map((register) => {
    const openShift = register.shifts[0] ?? null;
    const status: CashRegisterSummaryRow['status'] = openShift ? 'IN_USE' : blocked.has(register.id) ? 'PLAN_BLOCKED' : 'FREE';
    const hideCash = status === 'IN_USE' && settings.blindClose && !viewerIsSupervisor;

    return {
      id: register.id,
      name: register.name,
      branchId: register.branchId,
      branchName: register.branch.name,
      status,
      lastClosedCash: hideCash ? null : register.lastClosedCash.toNumber(),
      openShift: openShift ? { id: openShift.id, openedByUserId: openShift.openedByUserId, openedAt: openShift.openedAt } : null,
      pendingSupplierPayments: pendingByRegister.get(register.id) ?? [],
      lastShiftOpenedAt: lastShiftOpenedAtByRegister.get(register.id) ?? null,
    };
  });
}
