import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import {
  archiveCashRegisterData,
  cashRegisterHasOpenShiftData,
  cashRegisterHasPendingSupplierPaymentsData,
  countActiveCashRegistersData,
} from '@/features/cash-registers/data/archive-cash-register.data';
import { lockBranchCashRegistersAdvisoryData, lockCashRegisterData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import type { ArchiveCashRegisterInput } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { fireLog } from '@/features/global/utils/fire-log';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { lockOpenBranchForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { prisma } from '@/lib/prisma';

/**
 * Archive Cash Register Service
 *
 * Spec §4.2 "Archivar". Lock order: store KEY SHARE → branch KEY SHARE
 * (`lockOpenBranchForStockData`; archived → `errors.branch.notFound`) →
 * the branch's cash-registers advisory → register NO KEY UPDATE → open
 * shift, cash left, pending supplier payments, "last active register" (S7,
 * T21) → `deletedAt`.
 */
export async function archiveCashRegisterService(input: ArchiveCashRegisterInput, actor: { userId: string }): Promise<void> {
  if (!isCashRegistersAvailable(input.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const branchOpen = await lockOpenBranchForStockData(tx, input.branchId);
    if (!branchOpen) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

    await lockBranchCashRegistersAdvisoryData(tx, input.branchId);

    const register = await lockCashRegisterData(tx, input.registerId, 'NO KEY UPDATE');
    if (!register || register.deletedAt || register.storeId !== input.storeId || register.branchId !== input.branchId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    }

    if (await cashRegisterHasOpenShiftData(tx, input.registerId)) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_HAS_OPEN_SHIFT);
    }

    if (register.lastClosedCash > 0) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_HAS_CASH);
    }

    if (await cashRegisterHasPendingSupplierPaymentsData(tx, input.registerId)) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_HAS_SUPPLIER_PAYMENTS);
    }

    const activeCount = await countActiveCashRegistersData(tx, input.branchId);
    if (activeCount <= 1) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_LAST);

    await archiveCashRegisterData(tx, input.registerId);
  }, STOCK_TRANSACTION_OPTIONS);

  fireLog({
    userId: actor.userId,
    storeId: input.storeId,
    action: ACTIVITY_ACTIONS.CASH_REGISTER_ARCHIVED,
    entityType: ENTITY_TYPES.CASH_REGISTER,
    entityId: input.registerId,
  });
}
