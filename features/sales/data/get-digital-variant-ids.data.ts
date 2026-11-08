import { prisma } from '@/lib/prisma'

/**
 * Get Digital Variant Ids Data
 *
 * Which of these variants of the store belong to a digital product. The cart
 * preview uses it to price shipping like the sale will (digital lines pay no
 * shipping — sales-digital-delivery-plan.md, fase 2) from the database, never
 * from a flag the screen sends.
 */
export async function getDigitalVariantIdsData(storeId: string, variantIds: string[]): Promise<Set<string>> {
  if (variantIds.length === 0) return new Set()
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: [...new Set(variantIds)] }, product: { storeId, isDigital: true } },
    select: { id: true },
  })
  return new Set(variants.map((variant) => variant.id))
}
