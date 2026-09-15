import { prisma } from '@/lib/prisma'

/**
 * Count anonymous orders (userId IS NULL) that match a given email.
 * Used by the auth callback to decide whether to show the claim flow.
 */
export async function countClaimableOrdersByEmailData(email: string): Promise<number> {
  return prisma.order.count({
    where: { userId: null, customerEmail: email },
  })
}
