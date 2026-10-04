/**
 * Get User Stores Data
 *
 * Data layer function to fetch user's stores for the dashboard.
 * Returns limited stores (for display) plus total count.
 * Includes both owned stores and employee stores with role discriminant.
 *
 * @param supabaseId - The Supabase user ID
 * @param limit - Maximum number of stores to return. If undefined, returns all stores.
 * @returns User with stores and account type, or null if not found
 */

import type { UserStoreItem } from '@/features/employees/types/employee.types';
import { DEFAULT_ACCOUNT_TYPE } from '@/features/subscriptions/config';
import { prisma } from '@/lib/prisma';

export async function getUserStoresData(supabaseId: string, limit?: number) {
  try {
    const userData = await prisma.user.findUnique({
      where: {
        supabaseId,
      },
      include: {
        subscription: {
          select: {
            accountType: true,
          },
        },
        _count: {
          select: {
            stores: { where: { deletedAt: null } },
          },
        },
      },
    });

    if (!userData) {
      return null;
    }

    const [ownedStores, employeeStores] = await Promise.all([
      prisma.store.findMany({
        where: { ownerId: userData.id, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        ...(limit !== undefined && { take: limit }),
      }),
      prisma.store.findMany({
        where: {
          deletedAt: null,
          employees: {
            some: { userId: userData.id, is_active: true },
          },
        },
        orderBy: { createdAt: 'desc' },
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

    const allStores = [...ownedItems, ...employeeItems];
    const limitedStores = limit !== undefined ? allStores.slice(0, limit) : allStores;

    return {
      stores: limitedStores,
      accountType: userData.subscription?.accountType ?? DEFAULT_ACCOUNT_TYPE,
      totalCount: userData._count.stores + employeeItems.length,
    };
  } catch (error) {
    console.error('Error fetching user stores:', error);
    throw new Error('Failed to fetch user stores from database');
  }
}
