"use client";

import { CashSettingsPanel } from "@/features/cash-registers/components/admin/cash-settings-panel";
import type { PosCashCardProps } from "@/features/stores/types/components";

/**
 * The store's cash settings as one more card of `settings/pos`. The form itself is the
 * cash-registers feature's `CashSettingsPanel`.
 */
export function PosCashCard({ storeId, settings }: PosCashCardProps) {
  return <CashSettingsPanel storeId={storeId} settings={settings} />;
}
