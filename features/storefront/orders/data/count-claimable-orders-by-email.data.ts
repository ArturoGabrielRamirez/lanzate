import { prisma } from '@/lib/prisma'

/**
 * Count anonymous orders (userId IS NULL) that match a given email.
 * Used by the auth callback and the login action to decide whether to
 * redirect to the claim flow.
 *
 * @param dismissedAfter - If the user previously dismissed the claim prompt
 *   ("No son mis pedidos"), pass their `claimPromptDismissedAt` here so only
 *   orders placed AFTER that dismissal count — otherwise a dismissal would
 *   silence the prompt forever, even for genuinely new guest orders placed
 *   later with the same email.
 */
export async function countClaimableOrdersByEmailData(
  email: string,
  dismissedAfter?: Date | null,
): Promise<number> {
  return prisma.order.count({
    where: {
      userId: null,
      customerEmail: email,
      ...(dismissedAfter ? { createdAt: { gt: dismissedAfter } } : {}),
    },
  })
}
