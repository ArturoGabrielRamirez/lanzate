"use client";

import { Info } from "lucide-react";
import { useTranslations } from "next-intl";

import { Item } from "@/features/global/components/item/item";

interface StoreStepHintProps {
    /** Key under `store.create.form.steps` whose text is shown */
    stepKey: "basicInfo" | "media" | "contact" | "fulfillment" | "settings";
    /** Which text of the step is shown: the hint, or the description (used by the first step) */
    text?: "hint" | "description";
    variant?: "info" | "warning";
}

/**
 * StoreStepHint - Alert shown inside each step, between the step dots and the first field,
 * so it takes the same width as the fields.
 */
export function StoreStepHint({ stepKey, text = "hint", variant = "info" }: StoreStepHintProps) {
    const t = useTranslations("store.create.form.steps");

    return (
        <Item
            layout="horizontal"
            size="sm"
            padding="sm"
            rounded="none"
            iconRounded="none"
            variant={variant}
            icon={<Info className="h-4 w-4" />}
            iconVariant={variant}
            description={t(`${stepKey}.${text}`)}
        />
    );
}
