/**
 * Update Sale Event Status Data Function
 *
 * Single-field status update used by pause, resume, and archive actions.
 * Guards with storeId to prevent cross-store updates.
 */

import { prisma } from '@/features/core';
import { type SaleEventStatus } from '@/features/sale-events/types';

import type { SaleEvent } from '@prisma/client';

export async function updateSaleEventStatusData(
  id: string,
  storeId: string,
  status: SaleEventStatus,
): Promise<SaleEvent> {
  return prisma.saleEvent.update({
    where: { id, storeId },
    data: { status },
  });
}
