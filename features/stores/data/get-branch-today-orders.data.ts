import type { BranchTodayOrder, GetBranchTodayOrdersInput } from '@/features/stores/types/branch-detail.types';
import { prisma } from '@/lib/prisma';

export async function getBranchTodayOrdersData({
  branchId,
  storeId,
  start,
  end,
}: GetBranchTodayOrdersInput): Promise<BranchTodayOrder[]> {
  const orders = await prisma.order.findMany({
    where: {
      branchId,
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
  }));
}
