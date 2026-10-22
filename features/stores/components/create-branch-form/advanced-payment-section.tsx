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
import { Field, FieldDescription, FieldLabel } from "@/features/shadcn/components/ui/field";
import { Textarea } from "@/features/shadcn/components/ui/textarea";
import { SurchargeField } from "@/features/stores/components/create-branch-form/surcharge-field";
import type { AdvancedSectionProps } from "@/features/stores/types/branch-payment-methods.types";

/**
 * AdvancedPaymentSection
 *
 * Collapsible "Avanzado · Recargo y notas" panel.
 * Auto-opens when surchargeValue > 0 or internalNote is non-empty.
 */
export function AdvancedPaymentSection({
    config,
    onChange,
    isPercentage,
}: AdvancedSectionProps) {
    const t = useTranslations("store.create.branch.steps.paymentMethods");

    const shouldAutoOpen = config.surchargeValue > 0 || !!(config.internalNote?.trim());
    const [isOpen, setIsOpen] = useState(shouldAutoOpen);

    return (
        <Collapsible open={isOpen} onOpenChange={setIsOpen}>
            <CollapsibleTrigger asChild>
                <Button
                  variant="link"
                  size="xs"
                  className="h-auto gap-1.5 px-0 py-1 font-normal text-muted-foreground no-underline hover:text-foreground hover:no-underline"
                  data-testid="advanced-section-trigger"
                >
                    {isOpen ? (
                        <ChevronDown className="size-3.5 shrink-0" />
                    ) : (
                        <ChevronRight className="size-3.5 shrink-0" />
                    )}
                    <span>{t("advanced.title")}</span>
                </Button>
            </CollapsibleTrigger>

            <CollapsibleContent className="overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0">
                <div className="space-y-2 pt-1">
                    <SurchargeField
                        isPercentage={isPercentage}
                        value={config.surchargeValue}
                        label={isPercentage ? t("surchargeValuePercentage") : t("surchargeValueFixed")}
                        percentageLabel={`${t("surchargeTypePercentage")} — ${t("surchargeValuePercentage")}`}
                        fixedLabel={`${t("surchargeTypeFixed")} — ${t("surchargeValueFixed")}`}
                        onTypeChange={(type) => onChange({ surchargeType: type })}
                        onValueChange={(val) => onChange({ surchargeValue: val })}
                    />
                    <Field>
                        <FieldLabel>{t("advanced.internalNoteLabel")}</FieldLabel>
                        <Textarea
                            value={config.internalNote ?? ""}
                            onChange={(e) => onChange({ internalNote: e.target.value || undefined })}
                            placeholder={t("advanced.internalNoteHint")}
                            maxLength={500}
                            rows={2}
                            data-testid="internal-note-textarea"
                        />
                        <FieldDescription>{t("advanced.internalNoteHint")}</FieldDescription>
                    </Field>
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
}
