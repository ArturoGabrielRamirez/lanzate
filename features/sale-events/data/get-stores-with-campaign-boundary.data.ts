import { prisma } from '@/lib/prisma'

/**
 * Subdomains of the stores with a campaign that started or ended in the time
 * window `(from, to]` (M28) — a paused or archived campaign doesn't change
 * prices on its own, so only active ones count.
 */
export async function getStoresWithCampaignBoundaryData(from: Date, to: Date): Promise<string[]> {
  const stores = await prisma.store.findMany({
    where: {
      saleEvents: {
        some: {
          status: 'ACTIVE',
          OR: [{ startAt: { gt: from, lte: to } }, { endAt: { gt: from, lte: to } }],
        },
      },
    },
    select: { subdomain: true },
  })

  return stores.map((store) => store.subdomain)
}
