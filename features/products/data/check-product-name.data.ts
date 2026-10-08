import { prisma } from '@/lib/prisma';

export async function checkProductNameData(storeId: string, name: string): Promise<number> {
  return prisma.product.count({
    where: {
      storeId,
      name: { equals: name, mode: 'insensitive' },
      status: { not: 'ARCHIVED' },
    },
  });
}
