/**
 * Get Bundle Store ID Data Function
 *
 * Minimal lookup used by bundle-mutation actions to resolve which store a
 * bundle belongs to before running a store-access check — mirrors
 * get-product-store-id.data.ts for bundles.
 */
import { prisma } from '@/lib/prisma';

export async function getBundleStoreIdData(bundleId: string): Promise<string | null> {
  const bundle = await prisma.productBundle.findUnique({
    where: { id: bundleId },
    select: { storeId: true },
  });

  return bundle?.storeId ?? null;
}
