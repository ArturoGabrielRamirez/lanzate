import { prisma } from '@/lib/prisma';

import type { GeneralSettingsFormState } from '@/features/stores/types/general-settings.types';

export async function getStoreGeneralSettingsData(storeId: string): Promise<GeneralSettingsFormState | null> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { isEnabled: true, storefrontEnabled: true },
  });

  if (!store) return null;

  return {
    isEnabled: store.isEnabled,
    storefrontEnabled: store.storefrontEnabled,
  };
}
