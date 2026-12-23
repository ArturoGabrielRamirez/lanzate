import { prisma } from '@/lib/prisma'

/** The email of the store's owner, where the withdrawal alert goes. Null if the store has no owner row. */
export async function findStoreOwnerEmailData(storeId: string): Promise<string | null> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { owner: { select: { email: true } } },
  })
  return store?.owner.email ?? null
}
