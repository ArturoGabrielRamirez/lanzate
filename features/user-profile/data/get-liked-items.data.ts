/**
 * Get Liked Items Data Function
 *
 * One page of what a user has liked, newest first: variants of products and/or stores, plus the total of
 * each. Everything they liked is returned, including things that are no longer public (an archived variant,
 * a closed store): the likes keep counting, so they stay in the list. The service marks which ones can
 * still be opened.
 *
 * It reads one row more than `take` per kind, so the service knows whether there is a next page without a
 * second query. The id breaks ties between likes given in the same instant, so pages never repeat or skip.
 *
 * @param userId - Database ID of the user whose likes are read
 * @param page   - Which kind to read ('all' = both), the rows to skip and the rows per page
 */

import { prisma } from '@/features/core';

export async function getLikedItemsData(
  userId: string,
  page: { kind: 'variants' | 'stores' | 'all'; skip: number; take: number },
) {
  const { kind, skip, take } = page;
  const withVariants = kind === 'variants' || kind === 'all';
  const withStores = kind === 'stores' || kind === 'all';
  const order = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];

  const [variants, stores, variantTotal, storeTotal] = await Promise.all([
    withVariants
      ? prisma.productLike.findMany({
          where: { userId },
          orderBy: order,
          skip,
          take: take + 1,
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
                    store: {
                      select: { name: true, subdomain: true, isEnabled: true, storefrontEnabled: true, deletedAt: true },
                    },
                  },
                },
              },
            },
          },
        })
      : [],
    withStores
      ? prisma.storeLike.findMany({
          where: { userId },
          orderBy: order,
          skip,
          take: take + 1,
          select: {
            id: true,
            createdAt: true,
            store: {
              select: {
                name: true,
                subdomain: true,
                logoUrl: true,
                isEnabled: true,
                storefrontEnabled: true,
                deletedAt: true,
              },
            },
          },
        })
      : [],
    prisma.productLike.count({ where: { userId } }),
    prisma.storeLike.count({ where: { userId } }),
  ]);

  return { variants, stores, variantTotal, storeTotal };
}
