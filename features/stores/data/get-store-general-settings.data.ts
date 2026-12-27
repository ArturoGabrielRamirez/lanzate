import type { StoreGeneralSettingsData } from '@/features/stores/types/general-settings.types';
import { prisma } from '@/lib/prisma';


export async function getStoreGeneralSettingsData(storeId: string): Promise<StoreGeneralSettingsData | null> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { isEnabled: true, storefrontEnabled: true, name: true, description: true },
  });

  if (!store) return null;

  return {
    isEnabled: store.isEnabled,
    storefrontEnabled: store.storefrontEnabled,
    name: store.name,
    description: store.description,
  };
}
