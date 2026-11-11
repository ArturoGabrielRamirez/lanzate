import { AccountType } from '@prisma/client';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockBranchCashRegistersAdvisoryData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { cashRegisterNameExistsData, createCashRegisterData } from '@/features/cash-registers/data/create-cash-register.data';
import type { CashRegisterRow, CreateCashRegisterInput } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { fireLog } from '@/features/global/utils/fire-log';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { lockOpenBranchForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { hasReachedCashRegistersPerBranchLimit } from '@/features/subscriptions/config/accountLimits.utils';
import { prisma } from '@/lib/prisma';

/**
 * Create Cash Register Service
 *
 * Spec §4.2 "Crear". Lock order: store KEY SHARE → branch KEY SHARE
 * (`lockOpenBranchForStockData`; archived → `errors.branch.notFound`) →
 * the branch's cash-registers advisory → count active registers (plan limit)
 * → name check → insert [store, branch].
 */
export async function createCashRegisterService(input: CreateCashRegisterInput, actor: { userId: string }): Promise<CashRegisterRow> {
  if (!isCashRegistersAvailable(input.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const branchOpen = await lockOpenBranchForStockData(tx, input.branchId);
    if (!branchOpen) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

    await lockBranchCashRegistersAdvisoryData(tx, input.branchId);

    const branch = await tx.branch.findFirst({ where: { id: input.branchId, storeId: input.storeId }, select: { id: true } });
    if (!branch) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

    const store = await tx.store.findUnique({ where: { id: input.storeId }, select: { ownerId: true } });
    const subscription = store ? await tx.subscription.findUnique({ where: { userId: store.ownerId }, select: { accountType: true } }) : null;
    const accountType = subscription?.accountType ?? AccountType.FREE;

    const activeCount = await tx.cashRegister.count({ where: { branchId: input.branchId, deletedAt: null } });
    if (hasReachedCashRegistersPerBranchLimit(accountType, activeCount)) {
      const errorKey =
        accountType === AccountType.FREE
          ? CASH_REGISTERS_ERROR_MESSAGES.REGISTER_LIMIT_REACHED_FREE
          : accountType === AccountType.PRO
            ? CASH_REGISTERS_ERROR_MESSAGES.REGISTER_LIMIT_REACHED_PRO
            : CASH_REGISTERS_ERROR_MESSAGES.REGISTER_LIMIT_REACHED_EXCEEDED;
      throw new Error(errorKey);
    }

    if (await cashRegisterNameExistsData(input.branchId, input.name, undefined, tx)) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_NAME_TAKEN);
    }

    return createCashRegisterData(tx, { storeId: input.storeId, branchId: input.branchId, name: input.name.trim() });
  }, STOCK_TRANSACTION_OPTIONS);

  fireLog({
    userId: actor.userId,
    storeId: input.storeId,
    action: ACTIVITY_ACTIONS.CASH_REGISTER_CREATED,
    entityType: ENTITY_TYPES.CASH_REGISTER,
    entityId: result.id,
  });

  return result;
}
