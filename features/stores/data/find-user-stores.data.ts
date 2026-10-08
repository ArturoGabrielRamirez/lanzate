/**
 * Find User Stores Data Function
 *
 * Pure database operation to retrieve all stores owned by a user
 * AND stores where the user is an active employee.
 * Returns a unified list with a role discriminant on each item.
 *
 * @param userId - The database User ID (not supabaseId)
 * @returns Array of store items with role: 'OWNER' | 'EMPLOYEE'
 */
import type { UserStoreItem } from '@/features/employees/types/employee.types';
import { prisma } from '@/lib/prisma';


export async function findUserStoresData(userId: string): Promise<UserStoreItem[]> {
  const [ownedStores, employeeStores] = await Promise.all([
    prisma.store.findMany({
      where: {
        ownerId: userId,
        deletedAt: null,
      },
    }),
    prisma.store.findMany({
      where: {
        deletedAt: null,
        employees: {
          some: {
            userId,
            is_active: true,
          },
        },
      },
    }),
  ]);

  const ownedItems: UserStoreItem[] = ownedStores.map((store) => ({
    ...store,
    taxRate: store.taxRate.toNumber(),
    role: 'OWNER' as const,
  }));

  const seen = new Set<string>(ownedItems.map((s) => s.id));

  const employeeItems: UserStoreItem[] = employeeStores
    .filter((s) => !seen.has(s.id))
    .map((store) => ({
      ...store,
      taxRate: store.taxRate.toNumber(),
      role: 'EMPLOYEE' as const,
    }));

  return [...ownedItems, ...employeeItems];
}
