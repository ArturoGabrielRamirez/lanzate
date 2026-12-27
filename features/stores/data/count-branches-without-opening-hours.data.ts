import { Prisma } from '@prisma/client';

import { prisma } from '@/lib/prisma';

/**
 * Counts the active branches of a store that have no opening hours loaded (`openingHours` is null,
 * as a database NULL or as a JSON null). It feeds the warning banner of the branches list.
 */
export async function countBranchesWithoutOpeningHoursData(storeId: string): Promise<number> {
  return prisma.branch.count({
    where: {
      storeId,
      deletedAt: null,
      OR: [{ openingHours: { equals: Prisma.DbNull } }, { openingHours: { equals: Prisma.JsonNull } }],
    },
  });
}
