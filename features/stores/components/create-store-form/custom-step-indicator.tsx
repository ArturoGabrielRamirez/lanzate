"use client";

import { Image, Info, Phone, Settings, Truck } from "lucide-react";
import { useTranslations } from "next-intl";

import { GenericStepIndicator } from "@/features/global/multi-step-form/components/generic-step-indicator";
import type { StepConfig, StepIndicatorProps } from "@/features/global/multi-step-form/types/step-config";

const STEP_ICONS = [Info, Image, Phone, Truck, Settings];

export function CustomStepIndicator(props: StepIndicatorProps) {
    const t = useTranslations("store.create.form.stepIndicator");
    const stepConfigs: StepConfig[] = [
        { id: 1, label: t("basicInfo.label"), description: t("basicInfo.description") },
        { id: 2, label: t("media.label"), description: t("media.description") },
        { id: 3, label: t("contact.label"), description: t("contact.description") },
        { id: 4, label: t("fulfillment.label"), description: t("fulfillment.description") },
        { id: 5, label: t("settings.label"), description: t("settings.description") },
    ];
    return <GenericStepIndicator {...props} stepConfigs={stepConfigs} stepIcons={STEP_ICONS} />;
}
