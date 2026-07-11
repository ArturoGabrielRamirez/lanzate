import { prisma } from '@/lib/prisma'

/**
 * Atomically associate all anonymous orders for a given email with a user ID.
 * Returns the number of orders that were updated.
 */
export async function claimAnonymousOrdersByEmailData(
  email: string,
  userId: string
): Promise<number> {
  const { count } = await prisma.order.updateMany({
    where: { userId: null, customerEmail: email },
    data: { userId },
  })
  return count
}
