/**
 * Get Order Store ID Data Function
 *
 * Minimal lookup used by order-mutation actions to resolve which store an
 * order belongs to before running a store-access check — these actions only
 * receive orderId, not storeId.
 */
import { prisma } from '@/lib/prisma';

export async function getOrderStoreIdData(orderId: string): Promise<string | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { storeId: true },
  });

  return order?.storeId ?? null;
}
