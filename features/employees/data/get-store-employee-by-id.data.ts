import { prisma } from '@/features/core';

export async function getStoreEmployeeByIdData(id: string): Promise<{
  id: string;
  storeId: string;
  userId: string;
  role: import('@prisma/client').StoreEmployeeRole;
  user: { email: string; displayName: string | null; username: string | null };
  store: { name: string; owner: { email: string; displayName: string | null; username: string | null } };
} | null> {
  return prisma.storeEmployee.findUnique({
    where: { id },
    select: {
      id: true,
      storeId: true,
      userId: true,
      role: true,
      user: { select: { email: true, displayName: true, username: true } },
      store: {
        select: {
          name: true,
          owner: { select: { email: true, displayName: true, username: true } },
        },
      },
    },
  });
}
