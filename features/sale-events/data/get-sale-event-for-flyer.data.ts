/**
 * Get Sale Event For Flyer Data Function
 *
 * Fetches a single sale event by ID with full relations for flyer generation.
 * Extends getSaleEventByIdData to include store and active StoreTheme.
 * Guards with storeId to prevent cross-store access.
 */

import { prisma } from '@/features/core';

export type SaleEventForFlyer = Awaited<ReturnType<typeof getSaleEventForFlyerData>>;

export async function getSaleEventForFlyerData(
  eventId: string,
  storeId: string,
) {
  const event = await prisma.saleEvent.findFirst({
    where: { id: eventId, storeId },
    include: {
      saleEventProducts: {
        include: {
          product: {
            include: {
              images: {
                where: { isPrimary: true },
                take: 1,
                select: { url: true },
              },
            },
          },
        },
      },
      bundle: true,
      store: {
        select: {
          id: true,
          name: true,
          subdomain: true,
          logoUrl: true,
          themes: {
            where: { isActive: true },
            take: 1,
          },
        },
      },
    },
  });

  return event ?? null;
}
