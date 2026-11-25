"use client";

import { CashSettingsPanel } from "@/features/cash-registers/components/admin/cash-settings-panel";
import { usePosAccordionSection } from "@/features/stores/hooks/use-pos-accordion-section";
import type { PosCashCardProps } from "@/features/stores/types/components";

/**
 * The store's cash settings as one more card of `settings/pos`, opened and
 * closed by the page's accordion. The form itself is the cash-registers
 * feature's `CashSettingsPanel`.
 */
export function PosCashCard({ storeId, settings }: PosCashCardProps) {
  const { isExpanded, toggle } = usePosAccordionSection("cash");

  return <CashSettingsPanel storeId={storeId} settings={settings} isExpanded={isExpanded} onToggle={toggle} />;
}
