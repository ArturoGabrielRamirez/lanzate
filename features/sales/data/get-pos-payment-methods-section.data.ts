import { findActiveStoreBranchData } from '@/features/sales/data/find-active-store-branch.data'
import { findPosPaymentMethodsData } from '@/features/sales/data/find-pos-payment-methods.data'
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'
import { prisma } from '@/lib/prisma'

/**
 * Get POS Payment Methods Section Data
 *
 * The `paymentMethods` part of the POS store data: the enabled payment methods of a
 * branch. The access to the store was already checked by the caller, but that permission
 * is over `storeId` only, so the branch must belong to that store and not be archived
 * (otherwise another store's branch id would return its data). Throws before reading
 * anything when it does not. Read-only.
 */
export async function getPosPaymentMethodsSectionData(
  storeId: string,
  branchId: string,
): Promise<BranchPaymentMethodRow[]> {
  if (!(await findActiveStoreBranchData(prisma, branchId, storeId))) {
    throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND)
  }

  return findPosPaymentMethodsData(storeId, branchId)
}
