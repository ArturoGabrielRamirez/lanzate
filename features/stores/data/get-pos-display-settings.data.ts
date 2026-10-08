import type { PosDisplaySettingsRow } from "@/features/stores/types/pos-settings.types";
import { prisma } from "@/lib/prisma";

const DISPLAY_SELECT = { id: true, storeId: true, showProductCost: true, roundTotals: true, notesRequirement: true } as const;

export async function getPosDisplaySettingsData(
  storeId: string,
): Promise<PosDisplaySettingsRow> {
  try {
    return await prisma.storePosSettings.upsert({ where: { storeId }, create: { storeId }, update: {}, select: DISPLAY_SELECT });
  } catch {
    const existing = await prisma.storePosSettings.findUnique({ where: { storeId }, select: DISPLAY_SELECT });
    if (!existing) throw new Error(`Failed to get or create POS display settings for store ${storeId}`);
    return existing;
  }
}
