"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/features/global/components/button/button";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/features/shadcn/components/ui/collapsible";
import { Switch } from "@/features/shadcn/components/ui/switch";
import type { PosVisibilitySectionProps } from "@/features/stores/types/branch-payment-methods.types";

/**
 * PosVisibilitySection
 *
 * Collapsible "Visibilidad en POS" panel that mirrors the structure of
 * AdvancedPaymentSection. Renders per-method toggles that control what the
 * seller sees during checkout.
 *
 * Returns null for methods where no toggles apply (CASH, ACCOUNT, OTHER).
 * Auto-opens when any toggle is currently false.
 */
export function PosVisibilitySection({ method, config, onChange }: PosVisibilitySectionProps) {
    const t = useTranslations("store.create.branch.steps.paymentMethods");

    const isTransferOrMp = method === "TRANSFER" || method === "MERCADOPAGO";
    const isMercadopago = method === "MERCADOPAGO";
    const isCardWithBrands = method === "CARD" && !!(config.cardBrands?.length);

    // Determine whether this section has any applicable toggles
    const hasAnyToggle = isTransferOrMp || isCardWithBrands;

    // Compute auto-open state before any conditional returns (Rules of Hooks)
    const anyToggleOff =
        (isTransferOrMp && (!config.posShowCollectionCard || !config.posShowShareButtons)) ||
        (isMercadopago && !config.posShowQr) ||
        (isCardWithBrands && !config.posShowBrands);

    const [isOpen, setIsOpen] = useState(anyToggleOff);

    if (!hasAnyToggle) return null;

    return (
        <Collapsible open={isOpen} onOpenChange={setIsOpen}>
            <CollapsibleTrigger asChild>
                <Button
                  variant="link"
                  size="xs"
                  className="h-auto gap-1.5 px-0 py-1 font-normal text-muted-foreground no-underline hover:text-foreground hover:no-underline"
                  data-testid="pos-visibility-section-trigger"
                >
                    {isOpen ? (
                        <ChevronDown className="size-3.5 shrink-0" />
                    ) : (
                        <ChevronRight className="size-3.5 shrink-0" />
                    )}
                    <span>{t("posVisibility.title")}</span>
                </Button>
            </CollapsibleTrigger>

            <CollapsibleContent className="overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0">
                <div className="space-y-3 pt-1">
                    {/* posShowCollectionCard — TRANSFER and MERCADOPAGO */}
                    {isTransferOrMp && (
                        <label className="flex items-center justify-between gap-3 cursor-pointer">
                            <span className="text-xs">{t("posVisibility.showCollectionCard")}</span>
                            <Switch
                                checked={config.posShowCollectionCard}
                                onCheckedChange={(checked) => onChange({ posShowCollectionCard: checked })}
                                data-testid="pos-toggle-show-collection-card"
                            />
                        </label>
                    )}

                    {/* posShowShareButtons — TRANSFER and MERCADOPAGO */}
                    {isTransferOrMp && (
                        <label className="flex items-center justify-between gap-3 cursor-pointer">
                            <span className="text-xs">{t("posVisibility.showShareButtons")}</span>
                            <Switch
                                checked={config.posShowShareButtons}
                                onCheckedChange={(checked) => onChange({ posShowShareButtons: checked })}
                                data-testid="pos-toggle-show-share-buttons"
                            />
                        </label>
                    )}

                    {/* posShowQr — MERCADOPAGO only */}
                    {isMercadopago && (
                        <label className="flex items-center justify-between gap-3 cursor-pointer">
                            <span className="text-xs">{t("posVisibility.showQr")}</span>
                            <Switch
                                checked={config.posShowQr}
                                onCheckedChange={(checked) => onChange({ posShowQr: checked })}
                                data-testid="pos-toggle-show-qr"
                            />
                        </label>
                    )}

                    {/* posShowBrands — CARD only when brands are configured */}
                    {isCardWithBrands && (
                        <label className="flex items-center justify-between gap-3 cursor-pointer">
                            <span className="text-xs">{t("posVisibility.showBrands")}</span>
                            <Switch
                                checked={config.posShowBrands}
                                onCheckedChange={(checked) => onChange({ posShowBrands: checked })}
                                data-testid="pos-toggle-show-brands"
                            />
                        </label>
                    )}
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
}
