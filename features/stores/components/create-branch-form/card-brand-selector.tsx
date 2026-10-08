"use client";

import { useTranslations } from "next-intl";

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
            <p className="text-sm font-medium">{t("cardBrands.sectionLabel")}</p>
            <div className="flex flex-wrap gap-2" data-testid="card-brand-selector">
                {CARD_BRANDS.map((brand) => {
                    const isSelected = selectedSet.has(brand);
                    return (
                        <button
                            key={brand}
                            type="button"
                            onClick={() => handleToggle(brand)}
                            aria-pressed={isSelected}
                            className={[
                                "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                                isSelected
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-background text-foreground hover:bg-muted",
                            ].join(" ")}
                            data-testid={`card-brand-chip-${brand}`}
                        >
                            {t(`cardBrands.brands.${brand}`)}
                        </button>
                    );
                })}
            </div>
            <p className="text-xs text-muted-foreground">{t("cardBrands.noSelectionHint")}</p>
        </div>
    );
}
