import { cache } from 'react';

import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import type { OrderDetailCashContextRow, OrderDetailPaymentShift } from '@/features/sales/types/order-detail.types';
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

/**
 * Get Order Detail Cash Context Data
 *
 * The cash-registers side of the order detail for one viewer (cash registers
 * spec §6.2, stage 11): the store's effective mode, the viewer's own open
 * shift, and the shift of each payment of the order that has one (register,
 * cashier, status) for its line and for R6.
 *
 * - Outside the release flag: no cash query at all, mode `DISABLED`.
 * - `DISABLED` (also with the flag): no open shift is looked for.
 * - The payments' shifts are read whatever the mode, because the server applies
 *   R6 to any payment of a shift (§4.9). A store that never had cash registers
 *   has no payment with a shift, so nothing is queried.
 *
 * Read-only, no lock. Memoized per request like `getOrderDetailData`, whose
 * payments it reuses.
 */
export const getOrderDetailCashContextData = cache(
  async (orderId: string, storeId: string, viewerUserId: string): Promise<OrderDetailCashContextRow> => {
    const order = await getOrderDetailData(orderId, storeId);
    const shiftIds = [...new Set((order?.payments ?? []).flatMap((payment) => (payment.cashShiftId ? [payment.cashShiftId] : [])))];

    const settings = isCashRegistersAvailable(storeId) ? await getStoreCashSettingsData(prisma, storeId) : null;
    const mode = settings?.mode ?? 'DISABLED';

    const [openShift, shifts] = await Promise.all([
      mode === 'DISABLED'
        ? null
        : prisma.cashShift.findFirst({
            where: { storeId, openedByUserId: viewerUserId, status: 'OPEN' },
            select: { id: true, register: { select: { name: true } } },
          }),
      shiftIds.length === 0
        ? []
        : prisma.cashShift.findMany({
            where: { id: { in: shiftIds }, storeId },
            select: { id: true, status: true, openedAt: true, openedByUserId: true, register: { select: { name: true } } },
          }),
    ]);

    const cashierIds = [...new Set(shifts.map((shift) => shift.openedByUserId))];
    const cashiers = cashierIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: cashierIds } },
          select: { id: true, displayName: true, username: true, isAnonymized: true },
        })
      : [];
    const cashierNameById = new Map(
      cashiers.map((user) => [user.id, user.isAnonymized ? null : (user.displayName ?? user.username)]),
    );

    const paymentShifts: Record<string, OrderDetailPaymentShift> = {};
    for (const shift of shifts) {
      paymentShifts[shift.id] = {
        status: shift.status,
        registerName: shift.register.name,
        cashierName: cashierNameById.get(shift.openedByUserId) ?? null,
        openedAt: shift.openedAt.toISOString(),
        isViewerShift: shift.openedByUserId === viewerUserId,
      };
    }

    return {
      mode,
      openShift: openShift ? { id: openShift.id, registerName: openShift.register.name } : null,
      paymentShifts,
    };
  },
);
