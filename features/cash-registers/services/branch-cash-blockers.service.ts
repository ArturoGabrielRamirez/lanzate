import { getBranchCashBlockersData } from '@/features/cash-registers/data/get-branch-cash-blockers.data';
import type { BranchCashBlockers } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import type { PrismaTransactionClient } from '@/features/global/types';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';

/**
 * Branch Cash Blockers Service
 *
 * Spec §4.12 "Archivar sucursal" (S7): a branch cannot be archived with an
 * open shift, with cash left in one of its registers, or with a pending
 * supplier payment.
 *
 * A store outside the release flag (§4.18) has none of the three and could
 * not resolve them anyway (withdrawing cash rejects with `notAvailable`), so
 * for it nothing is read and nothing blocks: archiving a branch behaves as it
 * did before cash registers.
 *
 * With `tx` this is the real check, inside the archiving transaction, after
 * the branch is held `FOR UPDATE`. Without it, it is the hint the
 * delete-branch dialog shows before the user confirms.
 */
export async function getBranchCashBlockersService(
  storeId: string,
  branchId: string,
  tx?: PrismaTransactionClient,
): Promise<BranchCashBlockers> {
  if (!isCashRegistersAvailable(storeId)) {
    return { hasOpenShifts: false, hasCashInRegisters: false, hasPendingSupplierPayments: false };
  }

  return getBranchCashBlockersData(branchId, tx);
}

/**
 * Throws the first cash blocker of the branch, each with a message that says
 * how to resolve it. Called by `deleteBranchService` and
 * `transferMainAndDeleteBranchService` right after their open-orders check.
 */
export async function assertBranchHasNoCashBlockersService(
  tx: PrismaTransactionClient,
  storeId: string,
  branchId: string,
): Promise<void> {
  const blockers = await getBranchCashBlockersService(storeId, branchId, tx);

  if (blockers.hasOpenShifts) throw new Error(BRANCH_ERROR_MESSAGES.HAS_OPEN_CASH_SHIFTS);
  if (blockers.hasCashInRegisters) throw new Error(BRANCH_ERROR_MESSAGES.HAS_CASH_IN_REGISTERS);
  if (blockers.hasPendingSupplierPayments) throw new Error(BRANCH_ERROR_MESSAGES.HAS_SUPPLIER_PAYMENTS);
}
