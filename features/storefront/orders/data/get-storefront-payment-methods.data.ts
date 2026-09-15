import type { StorefrontPaymentMethod } from '@/features/storefront/types/storefront-branches.types'
import { prisma } from '@/lib/prisma'

export async function getStorefrontPaymentMethodsData(
  branchId: string
): Promise<StorefrontPaymentMethod[]> {
  const methods = await prisma.branchPaymentMethod.findMany({
    where: { branchId, showInStorefront: true, isEnabled: true },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      method: true,
      label: true,
      surchargeType: true,
      surchargeValue: true,
    },
  })

  return methods.map((m) => ({
    id: m.id,
    type: m.method,
    label: m.label,
    surchargeType: m.surchargeType,
    surchargeValue: m.surchargeValue.toNumber(),
  }))
}
