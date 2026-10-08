import type { PosTopProduct } from '@/features/sales/types/pos.types'
import { prisma } from '@/lib/prisma'

export async function getTopProductsByStoreData(storeId: string): Promise<PosTopProduct[]> {
  const grouped = await prisma.orderItem.groupBy({
    by: ['productId'],
    where: { order: { storeId } },
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: 'desc' } },
    take: 4,
  })

  if (grouped.length === 0) return []

  const productIds = grouped.map((g) => g.productId)

  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: { images: { orderBy: { position: 'asc' }, take: 1 } },
  })

  const productMap = new Map(products.map((p) => [p.id, p]))

  const result: PosTopProduct[] = []
  for (const g of grouped) {
    const product = productMap.get(g.productId)
    if (!product) continue
    result.push({
      productId: g.productId,
      productName: product.name,
      imageUrl: product.images[0]?.url ?? null,
      totalSold: g._sum.quantity ?? 0,
    })
  }
  return result
}
