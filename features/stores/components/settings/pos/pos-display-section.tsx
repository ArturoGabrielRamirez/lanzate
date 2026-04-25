import { getStorePosDisplaySettingsAction } from "@/features/stores/actions/get-store-pos-display-settings.action";
import { PosDisplayCard } from "@/features/stores/components/settings/pos/pos-display-card";
import type { PosSectionProps } from "@/features/stores/types/components";

export async function PosDisplaySection({ storeId }: PosSectionProps) {
  const result = await getStorePosDisplaySettingsAction(storeId);
  if (result.hasError || !result.payload) return null;
  return <PosDisplayCard storeId={storeId} settings={result.payload} />;
}
