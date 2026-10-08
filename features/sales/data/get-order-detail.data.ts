import { cache } from 'react';

import { prisma } from '@/lib/prisma';

export const getOrderDetailData = cache(async (orderId: string, storeId: string) => {
  return prisma.order.findUnique({
    where: { id: orderId, storeId },
    include: {
      branch: { select: { id: true, name: true } },
      items: {
        include: {
          product: { select: { id: true, images: { where: { isPrimary: true }, select: { url: true }, take: 1 } } },
          variant: { select: { id: true, sku: true } },
        },
        orderBy: { createdAt: 'asc' },
      },
      fulfillments: {
        include: { branch: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'asc' },
      },
      payments: {
        include: { refunds: { orderBy: { processedAt: 'asc' } } },
        orderBy: { paidAt: 'asc' },
      },
      refunds: { orderBy: { processedAt: 'asc' } },
      user: { select: { id: true, email: true, username: true, isAnonymized: true } },
      events: { orderBy: { createdAt: 'asc' } },
    },
  });
});

export type OrderDetail = Awaited<ReturnType<typeof getOrderDetailData>>;
