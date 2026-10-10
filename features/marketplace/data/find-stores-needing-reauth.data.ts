import { prisma } from '@/lib/prisma'

export interface StoreNeedingReauth {
  id: string
  name: string
  subdomain: string
}

export async function findStoresNeedingReauthData(userId: string): Promise<StoreNeedingReauth[]> {
  const stores = await prisma.store.findMany({
    where: {
      ownerId: userId,
      deletedAt: null,
      mpConnection: { status: 'NEEDS_REAUTH' },
    },
    select: { id: true, name: true, subdomain: true },
  })
  return stores
}
