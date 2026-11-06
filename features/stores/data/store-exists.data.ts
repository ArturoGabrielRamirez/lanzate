import { prisma } from '@/lib/prisma';

/**
 * Whether a store with this ID exists (closed stores included).
 */
export async function storeExistsData(storeId: string): Promise<boolean> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { id: true },
  });

  return store !== null;
}
