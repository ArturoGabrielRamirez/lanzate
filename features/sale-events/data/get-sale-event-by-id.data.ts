/**
 * Get Sale Event By ID Data Function
 *
 * Fetches a single sale event by ID with full relations for the edit form
 * (whole products and picked variants — SALE_EVENT_ADMIN_INCLUDE).
 * Guards with storeId to prevent cross-store access.
 */

import { prisma } from '@/features/core';
import { SALE_EVENT_ADMIN_INCLUDE, serializeSaleEventTargets } from '@/features/sale-events/data/sale-event-admin-include';
import type { SaleEventWithProducts } from '@/features/sale-events/types';

export async function getSaleEventByIdData(
  id: string,
  storeId: string,
): Promise<SaleEventWithProducts | null> {
  const raw = await prisma.saleEvent.findFirst({
    where: { id, storeId },
    include: SALE_EVENT_ADMIN_INCLUDE,
  });

  if (!raw) return null;

  return serializeSaleEventTargets(raw) as unknown as SaleEventWithProducts;
}
