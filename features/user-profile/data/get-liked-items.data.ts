/**
 * Get Liked Items Data Function
 *
 * What a user has liked, newest first: variants of products and stores. Everything they liked is
 * returned, including things that are no longer public (an archived variant, a closed store): the likes
 * keep counting, so they stay in the list. The service marks which ones can still be opened.
 *
 * @param userId - Database ID of the user whose likes are read
 * @param take   - Most items per section
 */

import { prisma } from '@/features/core';

export async function getLikedItemsData(userId: string, take: number) {
  const [variants, stores] = await Promise.all([
    prisma.productLike.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take,
      select: {
        id: true,
        createdAt: true,
        variant: {
          select: {
            id: true,
            deletedAt: true,
            attributeValues: {
              select: { attributeValue: { select: { value: true, attribute: { select: { type: true } } } } },
            },
            product: {
              select: {
                name: true,
                slug: true,
                urlSlug: true,
                status: true,
                deletedAt: true,
                images: { where: { isPrimary: true }, select: { url: true }, take: 1 },
                store: { select: { name: true, subdomain: true, isEnabled: true, storefrontEnabled: true, deletedAt: true } },
              },
            },
          },
        },
      },
    }),
    prisma.storeLike.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take,
      select: {
        id: true,
        createdAt: true,
        store: {
          select: { name: true, subdomain: true, logoUrl: true, isEnabled: true, storefrontEnabled: true, deletedAt: true },
        },
      },
    }),
  ]);

  return { variants, stores };
}
