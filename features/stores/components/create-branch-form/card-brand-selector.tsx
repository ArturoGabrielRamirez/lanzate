"use client";

import { useTranslations } from "next-intl";

import { SelectableChip } from "@/features/global/components/selectable-chip/selectable-chip";
import { Text } from "@/features/global/components/typography/text/text";
import { CARD_BRANDS } from "@/features/stores/constants/branch-payment-methods.constants";
import type { CardBrandSelectorProps } from "@/features/stores/types/branch-payment-methods.types";

/**
 * CardBrandSelector
 *
 * Multi-select chip group for card brand configuration.
 * Used inside PaymentMethodConfigDialog when method === 'CARD'.
 *
 * No minimum selection is enforced: empty array means "accepts all brands".
 */
export function CardBrandSelector({ selected, onChange }: CardBrandSelectorProps) {
    const t = useTranslations("store.create.branch.steps.paymentMethods");

    const selectedSet = new Set(selected ?? []);

    const handleToggle = (brand: string) => {
        if (selectedSet.has(brand)) {
            onChange(Array.from(selectedSet).filter((b) => b !== brand));
        } else {
            onChange([...Array.from(selectedSet), brand]);
        }
    };

    return (
        <div className="space-y-2">
            <Text size="xs" tone="inherit" weight="medium">{t("cardBrands.sectionLabel")}</Text>
            <div className="flex flex-wrap gap-2" data-testid="card-brand-selector">
                {CARD_BRANDS.map((brand) => {
                    const isSelected = selectedSet.has(brand);
                    return (
                        <SelectableChip
                            key={brand}
                            selected={isSelected}
                            onClick={() => handleToggle(brand)}
                            data-testid={`card-brand-chip-${brand}`}
                        >
                            {t(`cardBrands.brands.${brand}`)}
                        </SelectableChip>
                    );
                })}
            </div>
            <Text size="caption">{t("cardBrands.noSelectionHint")}</Text>
        </div>
    );
}
