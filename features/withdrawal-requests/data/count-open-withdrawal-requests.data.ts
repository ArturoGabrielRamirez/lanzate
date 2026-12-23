import { prisma } from '@/lib/prisma'

/** Requests of the store still waiting for a first answer, for the tab's counter. */
export async function countOpenWithdrawalRequestsData(storeId: string): Promise<number> {
  return prisma.withdrawalRequest.count({ where: { storeId, status: 'RECEIVED' } })
}
