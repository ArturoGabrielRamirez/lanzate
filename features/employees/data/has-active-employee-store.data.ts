/**
 * Has Active Employee Store Data
 *
 * Whether the user is an active employee of at least one store that still exists. Used by the private
 * layout, next to the owned-store read, to tell a brand-new account (no store of its own and no seat in any
 * store) from an employee who owns nothing: only the first one gets the "create your first store" onboarding
 * tour, which redirects to /dashboard.
 *
 * @param userId - The database user ID (not Supabase ID)
 */

import { prisma } from '@/lib/prisma';

export async function hasActiveEmployeeStoreData(userId: string): Promise<boolean> {
  const seat = await prisma.storeEmployee.findFirst({
    where: { userId, is_active: true, store: { deletedAt: null } },
    select: { id: true },
  });

  return seat !== null;
}
