import { prisma } from '@/lib/prisma'

export async function getVariantsStockData(
  variantIds: string[],
  branchId: string
): Promise<Record<string, number>> {
  if (variantIds.length === 0) return {}

  const rows = await prisma.variantInventory.findMany({
    where: { variantId: { in: variantIds }, branchId },
    select: { variantId: true, quantity: true },
  })

  const stockMap: Record<string, number> = {}
  for (const row of rows) {
    stockMap[row.variantId] = row.quantity
  }
  return stockMap
}
