import type { PrismaTransactionClient } from '@/features/global/types'
import type { SelectedPaymentMethodSnapshot } from '@/features/sales/types/order-creation.types'

/**
 * Find Storefront Payment Method Data
 *
 * The payment method a storefront buyer chose, if it is still offered online at
 * that branch (enabled and shown in the storefront — same filter as the
 * checkout list). Returned as the snapshot the order keeps, so the surcharge
 * the buyer was shown stays known even if the configuration changes (point 14).
 */
export async function findStorefrontPaymentMethodData(
  tx: PrismaTransactionClient,
  branchPaymentMethodId: string,
  branchId: string,
): Promise<SelectedPaymentMethodSnapshot | null> {
  const method = await tx.branchPaymentMethod.findFirst({
    where: { id: branchPaymentMethodId, branchId, isEnabled: true, showInStorefront: true },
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
