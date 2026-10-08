import type { UpdateGeneralSettingsData } from "@/features/stores/types/general-settings.types";
import { prisma } from "@/lib/prisma";

import type { Store } from "@prisma/client";

export async function updateStoreGeneralSettingsData(
  storeId: string,
  input: UpdateGeneralSettingsData,
): Promise<Store> {
  return prisma.store.update({
    where: { id: storeId },
    data: input,
  });
}
