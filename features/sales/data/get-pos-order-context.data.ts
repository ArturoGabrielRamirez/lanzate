import type { PosOrderContext } from '@/features/sales/types/order-creation.types'
import { buildSurchargeConfigs } from '@/features/sales/utils/payment-surcharge'
import { getBranchPaymentMethodsData } from '@/features/stores/data/get-branch-payment-methods.data'
import { getCheckoutSettingsData } from '@/features/stores/data/get-checkout-settings.data'
import { getMainBranchPaymentMethodsData } from '@/features/stores/data/get-main-branch-payment-methods.data'
import { prisma } from '@/lib/prisma'

/**
 * Get POS Order Context Data
 *
 * Store configuration the POS server needs to price and validate a sale:
 * tax rate, checkout settings (shipping, minimum, fiado, multiple payments),
 * the enabled payment methods (custom "Otro" ones with their key and name) and
 * their surcharges (point 14) — the branch's,
 * or the main branch's when payment methods are not configured per branch
 * (same rule as the POS screen).
 *
 * Read before the sale transaction: getCheckoutSettingsData upserts its row.
 */
export async function getPosOrderContextData(storeId: string, branchId: string): Promise<PosOrderContext> {
  const [store, settings] = await Promise.all([
    prisma.store.findUnique({ where: { id: storeId }, select: { taxRate: true } }),
    getCheckoutSettingsData(storeId),
  ])

  const branchMethods = settings.perBranchPaymentMethods
    ? await getBranchPaymentMethodsData(branchId)
    : await getMainBranchPaymentMethodsData(storeId)

  return {
    taxRate: store?.taxRate.toNumber() ?? 0,
    settings,
    branchMethods: branchMethods.map((m) => ({ method: m.method, customKey: m.customKey, label: m.label, isEnabled: m.isEnabled })),
    surcharges: buildSurchargeConfigs(branchMethods),
  }
}
