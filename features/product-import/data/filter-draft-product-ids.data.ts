import { prisma } from '@/lib/prisma';

/** Of these ids, the ones that are still DRAFT products of the store (not archived, not deleted). */
export async function filterDraftProductIdsData(storeId: string, productIds: string[]): Promise<string[]> {
  if (productIds.length === 0) return [];

  const rows = await prisma.product.findMany({
    where: { id: { in: productIds }, storeId, status: 'DRAFT', deletedAt: null },
    select: { id: true },
  });
  return rows.map((row) => row.id);
}
