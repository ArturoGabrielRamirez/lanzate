import { prisma } from '@/lib/prisma'

import type { StoreOwnerEmailInfo } from '@/features/sales/types/webhook.types'

export type { StoreOwnerEmailInfo }

export async function findStoreOwnerEmailData(storeId: string): Promise<StoreOwnerEmailInfo | null> {
  const result = await prisma.store.findUnique({
    where: { id: storeId },
    select: { name: true, owner: { select: { email: true } } },
  })
  if (!result) return null
  return { storeName: result.name, ownerEmail: result.owner.email }
}
