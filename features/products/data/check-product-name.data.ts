import type { ProductNameMatches } from '@/features/products/types/check-product-name.types';
import { prisma } from '@/lib/prisma';

/**
 * Non-archived products of the store with this name (any capitalization). `excludeProductId` leaves
 * out the product being edited, so it does not match itself.
 */
export async function checkProductNameData(
  storeId: string,
  name: string,
  excludeProductId?: string,
): Promise<ProductNameMatches> {
  const where = {
    storeId,
    name: { equals: name, mode: 'insensitive' as const },
    status: { not: 'ARCHIVED' as const },
    ...(excludeProductId ? { id: { not: excludeProductId } } : {}),
  };

  const [count, match] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findFirst({ where, select: { id: true, name: true }, orderBy: { createdAt: 'asc' } }),
  ]);

  return { count, match };
}
