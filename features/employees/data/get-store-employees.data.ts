/**
 * Get Store Employees Data Function
 *
 * Fetches all active StoreEmployee records for a store, including user relations.
 *
 * @param storeId - The store's database ID
 * @returns Array of active employees with user data
 */

import { prisma } from '@/features/core';
import type { StoreEmployeeWithUser } from '@/features/employees/types/employee.types';

export async function getStoreEmployeesData(storeId: string): Promise<StoreEmployeeWithUser[]> {
  return prisma.storeEmployee.findMany({
    where: {
      storeId,
      is_active: true,
    },
    include: {
      user: true,
    },
    orderBy: {
      hired_at: 'asc',
    },
  });
}
