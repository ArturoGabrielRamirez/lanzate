/**
 * Get Product Store ID Data Function
 *
 * Minimal lookup used by product-mutation actions to resolve which store a
 * product belongs to before running a store-access check.
 */
import { prisma } from '@/lib/prisma';

export async function getProductStoreIdData(productId: string): Promise<string | null> {
  const product = await prisma.product.findUnique({
    where: { id: productId, deletedAt: null }, // deleted products are hidden (sales-bajo-archived-variant-stock.md)
    select: { storeId: true },
  });

  return product?.storeId ?? null;
}
