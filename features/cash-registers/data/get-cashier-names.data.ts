import { prisma } from '@/lib/prisma';

/**
 * Get Cashier Names Data
 *
 * The name to show for each user id (cashiers who opened a shift): the
 * display name, or the username without one, and `null` for an anonymized
 * user. Repeated ids are read once; without ids it doesn't query. An id with
 * no user is missing from the map (callers read it as `null`).
 */
export async function getCashierNamesData(userIds: readonly string[]): Promise<Map<string, string | null>> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map();

  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, displayName: true, username: true, isAnonymized: true },
  });
  return new Map(users.map((user) => [user.id, user.isAnonymized ? null : (user.displayName ?? user.username)]));
}
