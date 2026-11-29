import { prisma } from '@/features/core';
import type { UntrackedProductRow } from '@/features/product-expiry/types';
import type { ExpiryQueryPaging } from '@/features/product-expiry/types/expiry-list.types';

/** Without paging, the first rows only (the cap the old panel had). */
const DEFAULT_TAKE = 100;

/**
 * The products of a store that do not track expiry, by name (then id, so a page never repeats or
 * skips a row between two products with the same name), optionally filtered by name and paged
 * with `skip` / `take`.
 */
export async function getProductsWithoutExpiryTrackingData(
  storeId: string,
  search?: string,
  paging: ExpiryQueryPaging = { skip: 0, take: DEFAULT_TAKE },
): Promise<UntrackedProductRow[]> {
  return prisma.product.findMany({
    where: {
      storeId,
      tracksExpiry: false,
      deletedAt: null,
      ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
    },
    select: { id: true, name: true, status: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    skip: paging.skip,
    take: paging.take,
  });
}
