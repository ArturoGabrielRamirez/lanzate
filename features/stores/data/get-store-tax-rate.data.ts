import { prisma } from '@/lib/prisma'

/**
 * Get Store Tax Rate Data
 *
 * Store tax rate as a percentage (0–100); 0 when the store does not exist.
 * Public read — the rate is shown to buyers in the storefront checkout.
 */
export async function getStoreTaxRateData(storeId: string): Promise<number> {
  const store = await prisma.store.findUnique({ where: { id: storeId }, select: { taxRate: true } })
  return store?.taxRate.toNumber() ?? 0
}
