import type { PosPermissionsSettingsRow } from "@/features/stores/types/pos-settings.types";
import { prisma } from "@/lib/prisma";

const PERMISSIONS_SELECT = { id: true, storeId: true, customerRequirement: true } as const;

export async function getPosPermissionsSettingsData(
  storeId: string,
): Promise<PosPermissionsSettingsRow> {
  try {
    return await prisma.storePosSettings.upsert({ where: { storeId }, create: { storeId }, update: {}, select: PERMISSIONS_SELECT });
  } catch {
    const existing = await prisma.storePosSettings.findUnique({ where: { storeId }, select: PERMISSIONS_SELECT });
    if (!existing) throw new Error(`Failed to get or create POS permissions settings for store ${storeId}`);
    return existing;
  }
}
