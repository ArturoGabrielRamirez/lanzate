import { prisma } from '@/lib/prisma'

/** The store a public request is for. Never returns more than the service needs. */
export async function findWithdrawalStoreData(subdomain: string) {
  return prisma.store.findUnique({
    where: { subdomain },
    select: { id: true, name: true, subdomain: true },
  })
}
