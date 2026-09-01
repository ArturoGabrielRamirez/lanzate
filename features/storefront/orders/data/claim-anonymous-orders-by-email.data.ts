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

/**
 * Claim a specific subset of anonymous orders by ID for a given email and user.
 *
 * Filters by both the provided IDs AND the double-guard
 * (userId IS NULL AND customerEmail = email) to prevent ID injection —
 * orders that are already claimed or belong to a different email are silently
 * ignored by the DB query.
 *
 * @param ids    - Array of order IDs the user selected
 * @param email  - The authenticated user's email (ownership guard)
 * @param userId - The database user ID to assign
 * @returns The count of records actually updated
 */
export async function claimSelectedOrdersByIdsData(
  ids: string[],
  email: string,
  userId: string
): Promise<number> {
  const { count } = await prisma.order.updateMany({
    where: {
      id: { in: ids },
      userId: null,
      customerEmail: email,
    },
    data: { userId },
  })
  return count
}
