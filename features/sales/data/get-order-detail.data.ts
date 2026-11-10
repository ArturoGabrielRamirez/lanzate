import { cache } from 'react';

import { prisma } from '@/lib/prisma';

export const getOrderDetailData = cache(async (orderId: string, storeId: string) => {
  return prisma.order.findUnique({
    where: { id: orderId, storeId },
    include: {
      branch: { select: { id: true, name: true } },
      items: {
        include: {
          product: {
            select: {
              id: true,
              trackInventory: true,
              // A deleted product has no page to link to (sales-bajo-archived-variant-stock.md)
              deletedAt: true,
              images: { where: { isPrimary: true }, select: { url: true }, take: 1 },
            },
          },
          variant: {
            select: {
              id: true,
              sku: true,
              // The original SKU of an archived variant (variantDisplaySku)
              deletedSku: true,
              trackInventory: true,
              attributeValues: { select: { attributeValue: { select: { value: true } } } },
            },
          },
          // Units already given back — see computeReturnedQuantities (audit A1)
          refundItems: { where: { refund: { status: 'SUCCEEDED' } }, select: { quantity: true } },
          inventoryMovements: { where: { type: 'RETURN_RESTOCK' }, select: { quantityDelta: true } },
        },
        orderBy: { createdAt: 'asc' },
      },
      fulfillments: {
        include: {
          branch: { select: { id: true, name: true } },
          // Each digital line's download permit (sales-digital-delivery-plan.md, fase 6) — never the token
          digitalGrants: {
            select: {
              id: true,
              downloadCount: true,
              downloadLimit: true,
              revokedAt: true,
              emailSentAt: true,
              orderItem: { select: { productNameSnapshot: true, variantNameSnapshot: true } },
            },
            orderBy: { createdAt: 'asc' },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
      payments: {
        include: { refunds: { orderBy: { processedAt: 'asc' } } },
        orderBy: { paidAt: 'asc' },
      },
      refunds: {
        include: { items: { select: { orderItemId: true, quantity: true, amount: true, returnToStock: true } } },
        orderBy: { processedAt: 'asc' },
      },
      user: { select: { id: true, email: true, username: true, isAnonymized: true } },
      events: { orderBy: { createdAt: 'asc' } },
    },
  });
});

export type OrderDetail = Awaited<ReturnType<typeof getOrderDetailData>>;
