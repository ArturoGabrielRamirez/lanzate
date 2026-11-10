/**
 * Get Sale Event For Flyer Data Function
 *
 * Fetches a single sale event by ID with full relations for flyer generation.
 * Extends getSaleEventByIdData to include store and active StoreTheme.
 * Guards with storeId to prevent cross-store access.
 */

import { prisma } from '@/features/core';
import {
  LIVE_SALE_EVENT_PRODUCTS,
  LIVE_SALE_EVENT_VARIANTS,
  SALE_EVENT_VARIANT_OPTION_SELECT,
  serializeSaleEventTargets,
} from '@/features/sale-events/data/sale-event-admin-include';

const PRIMARY_IMAGE = { where: { isPrimary: true }, take: 1, select: { url: true } } as const;

export type SaleEventForFlyer = Awaited<ReturnType<typeof getSaleEventForFlyerData>>;

export async function getSaleEventForFlyerData(
  eventId: string,
  storeId: string,
) {
  const event = await prisma.saleEvent.findFirst({
    where: { id: eventId, storeId },
    include: {
      saleEventProducts: {
        where: LIVE_SALE_EVENT_PRODUCTS,
        include: {
          product: {
            include: {
              images: PRIMARY_IMAGE,
              variants: { where: { deletedAt: null }, select: SALE_EVENT_VARIANT_OPTION_SELECT },
            },
          },
        },
      },
      // Picked variants (point 10), with their product name and image
      saleEventVariants: {
        where: LIVE_SALE_EVENT_VARIANTS,
        include: {
          variant: {
            select: {
              ...SALE_EVENT_VARIANT_OPTION_SELECT,
              product: {
                select: {
                  id: true,
                  name: true,
                  images: PRIMARY_IMAGE,
                  variants: { where: { deletedAt: null }, select: SALE_EVENT_VARIANT_OPTION_SELECT },
                },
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

  return event ? serializeSaleEventTargets(event) : null;
}
