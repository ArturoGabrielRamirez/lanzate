import type { StorefrontPaymentMethod } from '@/features/storefront/types/storefront-branches.types'
import { prisma } from '@/lib/prisma'

export async function getStorefrontPaymentMethodsData(
  branchId: string
): Promise<StorefrontPaymentMethod[]> {
  const [methods, branch] = await Promise.all([
    prisma.branchPaymentMethod.findMany({
      where: { branchId, showInStorefront: true, isEnabled: true },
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
