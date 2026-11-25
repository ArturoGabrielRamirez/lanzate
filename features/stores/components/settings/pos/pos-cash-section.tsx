import { getStoreCashSettingsData } from "@/features/cash-registers/data/get-store-cash-settings.data";
import { PosCashCard } from "@/features/stores/components/settings/pos/pos-cash-card";
import type { PosSectionProps } from "@/features/stores/types/components";
import { prisma } from "@/lib/prisma";

/**
 * Cash settings section of `settings/pos` (moved from the cash-registers
 * screen). The page renders it only inside the cash-registers release flag
 * and for the owner or `can_manage_branches`, the permission the save action
 * asks for.
 */
export async function PosCashSection({ storeId }: PosSectionProps) {
  const settings = await getStoreCashSettingsData(prisma, storeId);
  return <PosCashCard storeId={storeId} settings={settings} />;
}
