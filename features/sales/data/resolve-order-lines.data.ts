import type { PrismaTransactionClient } from '@/features/global/types'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type { ResolvedOrderLines } from '@/features/sales/types/order-creation.types'

/**
 * Resolve Order Lines Data
 *
 * First step of every sale (point 12): loads each line's variant from the
 * store and replaces the `productId` the client sent with the variant's real
 * product — campaigns, snapshots and reports must follow the variant, never a
 * product id picked by the client. Also reports the lines that can't be sold
 * any more: a deleted variant or a product that is not ACTIVE (draft, archived).
 * Each line also says whether its product is digital (Product.isDigital): the
 * server, never the client, decides which lines get a DIGITAL fulfillment
 * (sales-digital-delivery-plan.md, fase 2).
 *
 * @throws Error(NOT_FOUND) when a variant does not belong to the store
 */
export async function resolveOrderLinesData<TItem extends { variantId: string; productId: string }>(
  tx: PrismaTransactionClient,
  storeId: string,
  items: TItem[],
): Promise<ResolvedOrderLines<TItem & { isDigital: boolean }>> {
  const variants = await tx.productVariant.findMany({
    where: { id: { in: [...new Set(items.map((i) => i.variantId))] }, product: { storeId } },
    select: { id: true, productId: true, deletedAt: true, product: { select: { name: true, status: true, isDigital: true } } },
  })
  const variantById = new Map(variants.map((v) => [v.id, v]))

  const unavailable = new Set<string>()
  const resolved = items.map((item) => {
    const variant = variantById.get(item.variantId)
    if (!variant) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    if (variant.deletedAt || variant.product.status !== 'ACTIVE') unavailable.add(variant.product.name)
    return { ...item, productId: variant.productId, isDigital: variant.product.isDigital }
  })

  return { items: resolved, unavailableProducts: [...unavailable] }
}
