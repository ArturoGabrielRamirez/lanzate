/**
 * Get Liked Products Data Function
 *
 * Returns the ProductLike records for a given user, including product name,
 * slug, primary image, and the store info needed to link back to the
 * storefront product page.
 *
 * @param userId - Database ID of the user whose likes are being fetched
 * @returns Array of liked product entries with product and store info
 */

import { prisma } from '@/features/core';
import type { LikedProductEntry } from '@/features/user-profile/types';

export async function getLikedProductsData(userId: string): Promise<LikedProductEntry[]> {
  const records = await prisma.productLike.findMany({
    where: { userId },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          urlSlug: true,
          images: {
            where: { isPrimary: true },
            select: { url: true },
            take: 1,
          },
          store: {
            select: {
              name: true,
              subdomain: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return records.map((r) => ({
    id: r.id,
    createdAt: r.createdAt,
    product: r.product,
  }));
}
