import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockBranchCashRegistersAdvisoryData, lockCashRegisterData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { cashRegisterNameExistsData } from '@/features/cash-registers/data/create-cash-register.data';
import { renameCashRegisterData } from '@/features/cash-registers/data/rename-cash-register.data';
import type { CashRegisterRow, RenameCashRegisterInput } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { fireLog } from '@/features/global/utils/fire-log';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { lockOpenBranchForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { prisma } from '@/lib/prisma';

/**
 * Rename Cash Register Service
 *
 * Spec §4.2 "Renombrar". Lock order: store KEY SHARE → branch KEY SHARE
 * (`lockOpenBranchForStockData`; archived → `errors.branch.notFound`) →
 * the branch's cash-registers advisory → register NO KEY UPDATE → name check.
 */
export async function renameCashRegisterService(input: RenameCashRegisterInput, actor: { userId: string }): Promise<CashRegisterRow> {
  if (!isCashRegistersAvailable(input.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const branchOpen = await lockOpenBranchForStockData(tx, input.branchId);
    if (!branchOpen) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

    await lockBranchCashRegistersAdvisoryData(tx, input.branchId);

    const register = await lockCashRegisterData(tx, input.registerId, 'NO KEY UPDATE');
    if (!register || register.deletedAt || register.storeId !== input.storeId || register.branchId !== input.branchId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    }

    if (await cashRegisterNameExistsData(input.branchId, input.name, input.registerId, tx)) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_NAME_TAKEN);
    }

    return renameCashRegisterData(tx, input.registerId, input.name.trim());
  }, STOCK_TRANSACTION_OPTIONS);

  fireLog({
    userId: actor.userId,
    storeId: input.storeId,
    action: ACTIVITY_ACTIONS.CASH_REGISTER_RENAMED,
    entityType: ENTITY_TYPES.CASH_REGISTER,
    entityId: result.id,
  });

  return result;
}
