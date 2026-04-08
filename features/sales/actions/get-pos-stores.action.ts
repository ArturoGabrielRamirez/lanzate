'use server'

import { getUserBySupabaseId } from '@/features/auth/data'
import { getAuthUser } from '@/features/auth/utils'
import { actionWrapper } from '@/features/global/utils/action-wrapper'
import { formatSuccess } from '@/features/global/utils/format-response'
import { SALE_ERROR_MESSAGES, SALE_SUCCESS_MESSAGES } from '@/features/sales/constants'
import type { PosStore } from '@/features/sales/types/pos.types'
import { findUserStoresData } from '@/features/stores/data'

/**
 * Get POS Stores Action
 *
 * Fetches the authenticated user's stores for display in the POS store selector.
 * Called client-side after the POS shell renders, keeping the layout fast.
 *
 * @returns ServerResponse with array of PosStore items
 */
export async function getPosStoresAction() {
  return actionWrapper<PosStore[]>(async () => {
    const authUser = await getAuthUser()

    if (!authUser) {
      throw new Error(SALE_ERROR_MESSAGES.NOT_AUTHENTICATED)
    }

    const dbUser = await getUserBySupabaseId(authUser.id)
    const stores = await findUserStoresData(dbUser.id)

    // Payment methods moved from store-level to branch-level (BranchPaymentMethod).
    // Task Group 5 will wire this up via get-branch-payment-methods action.
    const posStores: PosStore[] = stores.map((store) => ({
      id: store.id,
      name: store.name,
      subdomain: store.subdomain,
      logoUrl: store.logoUrl ?? null,
      taxRate: Number(store.taxRate),
      paymentMethods: store.paymentMethods?.map((pm) => ({
        method: pm.method,
        label: pm.label,
        isEnabled: pm.isEnabled,
        surchargeRate: Number(pm.surchargeRate),
      })),
    }))

    return formatSuccess(SALE_SUCCESS_MESSAGES.STORES_LOADED, posStores)
  })
}
