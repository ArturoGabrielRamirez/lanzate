'use server'

import { requireAuth } from '@/features/auth/utils'
import type { ServerResponse } from '@/features/global/types'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { findActiveStoreBranchData } from '@/features/sales/data/find-active-store-branch.data'
import { findPosPaymentMethodsData } from '@/features/sales/data/find-pos-payment-methods.data'
import { getPosPaymentMethodsSchema } from '@/features/sales/schemas/pos-payment-methods.schema'
import type { GetPosPaymentMethodsInput } from '@/features/sales/schemas/pos-payment-methods.schema'
import {
  BRANCH_ERROR_MESSAGES,
  BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES,
  STORE_ERROR_MESSAGES,
} from '@/features/stores/constants/messages'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'
import { prisma } from '@/lib/prisma'

/**
 * Get POS Payment Methods Action
 *
 * The enabled payment methods of the till's branch (or the main branch, per the
 * store's setting) for the checkout dialog. Same control as the POS store list:
 * the owner or an employee with `can_create_orders`; the branch must belong to
 * that store and not be archived. Read-only, and the internal note is not sent.
 * getBranchPaymentMethodsAction stays `can_manage_branches` for the branch screens.
 */
export async function getPosPaymentMethodsAction(
  input: GetPosPaymentMethodsInput,
): Promise<ServerResponse<BranchPaymentMethodRow[]>> {
  return actionWrapper<BranchPaymentMethodRow[]>(async () => {
    const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED)

    const data = (await getPosPaymentMethodsSchema.validate(input, { abortEarly: false, stripUnknown: true })) as GetPosPaymentMethodsInput

    await requireStoreAccessForAction(data.storeId, dbUser.id, 'can_create_orders')

    // The permission is over storeId only: another store's branchId must not return its data
    if (!(await findActiveStoreBranchData(prisma, data.branchId, data.storeId))) {
      throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND)
    }

    const methods = await findPosPaymentMethodsData(data.storeId, data.branchId)

    return formatSuccess(BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES.FETCHED, methods)
  })
}
