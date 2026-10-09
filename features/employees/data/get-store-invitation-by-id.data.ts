import { prisma } from '@/features/core';

export async function getStoreInvitationByIdData(id: string): Promise<{
  id: string;
  storeId: string;
  email: string;
  role: import('@prisma/client').StoreEmployeeRole;
  status: import('@prisma/client').StoreInvitationStatus;
  token: string;
  store: { name: string; subdomain: string; ownerId: string };
} | null> {
  return prisma.storeInvitation.findUnique({
    where: { id },
    select: {
      id: true,
      storeId: true,
      email: true,
      role: true,
      status: true,
      token: true,
      store: { select: { name: true, subdomain: true, ownerId: true } },
    },
  });
}
