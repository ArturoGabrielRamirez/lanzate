import { prisma } from '@/lib/prisma'

export async function countWithdrawalRequestsByIpData(storeId: string, clientIpHash: string, since: Date): Promise<number> {
  return prisma.withdrawalRequest.count({ where: { storeId, clientIpHash, createdAt: { gte: since } } })
}

export async function countWithdrawalRequestsByEmailData(storeId: string, customerEmail: string, since: Date): Promise<number> {
  return prisma.withdrawalRequest.count({
    where: { storeId, customerEmail: { equals: customerEmail, mode: 'insensitive' }, createdAt: { gte: since } },
  })
}
