import { findPosCheckoutSettingsData } from '@/features/sales/data/find-pos-checkout-settings.data'
import { getBranchPaymentMethodsData } from '@/features/stores/data/get-branch-payment-methods.data'
import { getMainBranchPaymentMethodsData } from '@/features/stores/data/get-main-branch-payment-methods.data'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

/**
 * Find POS Payment Methods Data
 *
 * The enabled payment methods the checkout offers: the till's branch or the main
 * branch, depending on the store's `perBranchPaymentMethods` setting (the same
 * rule as getPosOrderContextData, so the checkout and the charge cannot differ).
 * Read-only. `internalNote` is the owner's: it never travels to the cashier.
 */
export async function findPosPaymentMethodsData(
  storeId: string,
  branchId: string,
): Promise<BranchPaymentMethodRow[]> {
  const settings = await findPosCheckoutSettingsData(storeId)
  const rows = settings.perBranchPaymentMethods
    ? await getBranchPaymentMethodsData(branchId)
    : await getMainBranchPaymentMethodsData(storeId)
  return rows.map((row) => ({ ...row, internalNote: null }))
}
