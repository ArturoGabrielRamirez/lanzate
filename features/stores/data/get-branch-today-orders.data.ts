import type { BranchTodayOrder, GetBranchTodayOrdersInput } from '@/features/stores/types/branch-detail.types';
import { prisma } from '@/lib/prisma';

/**
 * Today's orders of a branch: the ones charged there and the POS sales
 * charged at another branch to be picked up here (M3) — this branch hands
 * them over, so it has to see them.
 */
export async function getBranchTodayOrdersData({
  branchId,
  storeId,
  start,
  end,
}: GetBranchTodayOrdersInput): Promise<BranchTodayOrder[]> {
  const orders = await prisma.order.findMany({
    where: {
      OR: [{ branchId }, { fulfillments: { some: { branchId, type: 'PICKUP' } } }],
      storeId,
      createdAt: {
        gte: start,
        lte: end,
      },
    },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      saleNumber: true,
      customerName: true,
      total: true,
      currency: true,
      lifecycleStatus: true,
      paymentStatus: true,
      createdAt: true,
      branchId: true,
      branch: { select: { name: true } },
      _count: { select: { items: true } },
    },
  });

  return orders.map((order) => ({
    id: order.id,
    saleNumber: order.saleNumber,
    customerName: order.customerName,
    total: order.total.toNumber(),
    currency: order.currency,
    lifecycleStatus: order.lifecycleStatus,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt.toISOString(),
    itemCount: order._count.items,
    pickupFromBranchName: order.branchId !== branchId ? order.branch?.name ?? null : null,
  }));
}
