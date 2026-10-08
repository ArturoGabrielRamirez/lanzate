import { prisma } from '@/features/core';

export async function getStoreForInvitationData(
  storeId: string,
): Promise<{ id: string; name: string; subdomain: string; ownerId: string } | null> {
  return prisma.store.findUnique({
    where: { id: storeId },
    select: { id: true, name: true, subdomain: true, ownerId: true },
  });
}
