import { prisma } from '@/features/core';

export async function getStoreEmployeeByIdData(
  id: string,
): Promise<{ id: string; storeId: string; userId: string; role: import('@prisma/client').StoreEmployeeRole } | null> {
  return prisma.storeEmployee.findUnique({
    where: { id },
    select: { id: true, storeId: true, userId: true, role: true },
  });
}
