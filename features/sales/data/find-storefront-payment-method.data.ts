import type { PrismaTransactionClient } from '@/features/global/types'
import type { SelectedPaymentMethodSnapshot } from '@/features/sales/types/order-creation.types'
import { resolveStorefrontPaymentBranchIdData, STOREFRONT_PAYMENT_METHOD_WHERE } from '@/features/storefront/orders/data/resolve-storefront-payment-branch.data'

/**
 * Find Storefront Payment Method Data
 *
 * The payment method a storefront buyer chose, if it is still offered online at
 * that branch — same source branch and filter as the checkout list (M15, M16).
 * Returned as the snapshot the order keeps, so the surcharge the buyer was
 * shown stays known even if the configuration changes (point 14).
 */
export async function findStorefrontPaymentMethodData(
  tx: PrismaTransactionClient,
  branchPaymentMethodId: string,
  branchId: string,
): Promise<SelectedPaymentMethodSnapshot | null> {
  const sourceBranchId = await resolveStorefrontPaymentBranchIdData(branchId, tx)
  const method = await tx.branchPaymentMethod.findFirst({
    where: { id: branchPaymentMethodId, branchId: sourceBranchId, ...STOREFRONT_PAYMENT_METHOD_WHERE },
    select: { id: true, method: true, customKey: true, label: true, surchargeType: true, surchargeValue: true },
  })
  if (!method) return null

  return {
    branchPaymentMethodId: method.id,
    method: method.method,
    customKey: method.customKey,
    label: method.label,
    surchargeType: method.surchargeType,
    surchargeValue: method.surchargeValue.toNumber(),
  }
}
