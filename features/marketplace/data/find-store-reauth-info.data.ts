import { prisma } from '@/lib/prisma'

import type { MpNeedsReauthDetails } from '@/features/marketplace/types/marketplace.types'

export async function findStoreReauthInfoData(storeId: string): Promise<MpNeedsReauthDetails | null> {
  const result = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      name: true,
      subdomain: true,
      owner: { select: { email: true } },
    },
  })
  if (!result) return null
  return {
    storeId,
    storeName: result.name,
    storeSubdomain: result.subdomain,
    ownerEmail: result.owner.email,
  }
}
