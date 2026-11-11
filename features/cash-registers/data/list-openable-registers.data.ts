import { AccountType, type Prisma } from '@prisma/client';

import type { OpenableCashRegisterRow, PlanLimitedRegister } from '@/features/cash-registers/types/cash-registers.types';
import { blockedRegistersByPlan } from '@/features/cash-registers/utils/blocked-registers-by-plan';
import { getCashRegistersPerBranchLimit } from '@/features/subscriptions/config/accountLimits.utils';
import { prisma } from '@/lib/prisma';

/**
 * List Openable Registers Data
 *
 * Every active register of a branch, with its status (spec §4.3, "Cajas
 * abribles"; §4.2 plan downgrades): `FREE`, `IN_USE` (an open shift already
 * on it) or `PLAN_BLOCKED` (`blockedRegistersByPlan`, the newest ones over the
 * owner's plan limit).
 *
 * Read-only. Reused by `openCashShiftService` INSIDE its transaction (passing
 * `tx`, after it has already locked the chosen register `FOR NO KEY UPDATE`
 * — spec §4.0) to validate the register the person picked, so there is only
 * one place that decides a register's openable status.
 */
export async function listOpenableRegistersData(
  storeId: string,
  branchId: string,
  db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<OpenableCashRegisterRow[]> {
  const store = await db.store.findUnique({ where: { id: storeId }, select: { ownerId: true } });
  if (!store) return [];

  const subscription = await db.subscription.findUnique({
    where: { userId: store.ownerId },
    select: { accountType: true },
  });
  const accountType = subscription?.accountType ?? AccountType.FREE;
  const limit = getCashRegistersPerBranchLimit(accountType);

  const registers = await db.cashRegister.findMany({
    where: { storeId, branchId, deletedAt: null },
    select: {
      id: true,
      name: true,
      lastClosedCash: true,
      createdAt: true,
      shifts: { where: { status: 'OPEN' }, select: { id: true }, take: 1 },
    },
    orderBy: { createdAt: 'asc' },
  });

  const forPlanCheck: PlanLimitedRegister[] = registers.map((register) => ({
    id: register.id,
    branchId,
    createdAt: register.createdAt,
  }));
  const blocked = blockedRegistersByPlan(forPlanCheck, limit);

  return registers.map((register) => ({
    id: register.id,
    name: register.name,
    lastClosedCash: register.lastClosedCash.toNumber(),
    status: register.shifts.length > 0 ? 'IN_USE' : blocked.has(register.id) ? 'PLAN_BLOCKED' : 'FREE',
  }));
}
