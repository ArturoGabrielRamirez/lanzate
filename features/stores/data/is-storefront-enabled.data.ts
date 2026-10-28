import { prisma } from '@/lib/prisma';

/**
 * Is Storefront Enabled Data
 *
 * Whether the store currently takes online orders (Store.storefrontEnabled,
 * turned off from the general settings or when the owner requests account
 * deletion). False for a missing or closed store.
 */
export async function isStorefrontEnabledData(storeId: string): Promise<boolean> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { storefrontEnabled: true, deletedAt: true },
  });
  return !!store && store.storefrontEnabled && !store.deletedAt;
}
