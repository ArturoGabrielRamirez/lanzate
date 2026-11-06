import { resolveStorefrontPaymentBranchIdData, STOREFRONT_PAYMENT_METHOD_WHERE } from '@/features/storefront/orders/data/resolve-storefront-payment-branch.data'
import type { StorefrontPaymentMethod } from '@/features/storefront/types/storefront-branches.types'
import { prisma } from '@/lib/prisma'

/**
 * The payment methods an online buyer can pick at `branchId` — the branch's
 * own, or the main branch's when the store uses the same methods everywhere
 * (see resolveStorefrontPaymentBranchIdData).
 */
export async function getStorefrontPaymentMethodsData(
  branchId: string
): Promise<StorefrontPaymentMethod[]> {
  const sourceBranchId = await resolveStorefrontPaymentBranchIdData(branchId)
  const [methods, branch] = await Promise.all([
    prisma.branchPaymentMethod.findMany({
      where: { branchId: sourceBranchId, ...STOREFRONT_PAYMENT_METHOD_WHERE },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        method: true,
        label: true,
        customKey: true,
        surchargeType: true,
        surchargeValue: true,
      },
    }),
    prisma.branch.findUnique({
      where: { id: branchId },
      select: { store: { select: { mpConnection: { select: { status: true } } } } },
    }),
  ])

  // MercadoPago online checkout requires the store's own connected MP
  // account (split payments) — a store that hasn't connected simply
  // doesn't offer it, rather than falling back to any shared account.
  const isMpConnected = branch?.store.mpConnection?.status === 'CONNECTED'

  return methods
    .filter((m) => m.method !== 'MERCADOPAGO' || isMpConnected)
    .map((m) => ({
      id: m.id,
      type: m.method,
      label: m.label,
      customKey: m.customKey,
      surchargeType: m.surchargeType,
      surchargeValue: m.surchargeValue.toNumber(),
    }))
}
