import { getStorePosPermissionsSettingsAction } from "@/features/stores/actions/get-store-pos-permissions-settings.action";
import { PosPermissionsCard } from "@/features/stores/components/settings/pos/pos-permissions-card";
import type { PosSectionProps } from "@/features/stores/types/components";

export async function PosPermissionsSection({ storeId }: PosSectionProps) {
  const result = await getStorePosPermissionsSettingsAction(storeId);
  if (result.hasError || !result.payload) return null;
  return <PosPermissionsCard storeId={storeId} settings={result.payload} />;
}
