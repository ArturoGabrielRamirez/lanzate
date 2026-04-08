"use client";

import { Clock, CreditCard, Info, MapPin, Package, Phone } from "lucide-react";
import { useTranslations } from "next-intl";

import { GenericStepIndicator } from "@/features/global/multi-step-form/components/generic-step-indicator";
import type { StepConfig, StepIndicatorProps } from "@/features/global/multi-step-form/types/step-config";

const STEP_ICONS = [Info, Phone, MapPin, Package, Clock, CreditCard];

export function CustomStepIndicator(props: StepIndicatorProps) {
    const t = useTranslations("store.create.branch.stepIndicator");
    const stepConfigs: StepConfig[] = [
        { id: 1, label: t("basicInfo.label"), description: t("basicInfo.description") },
        { id: 2, label: t("contact.label"), description: t("contact.description") },
        { id: 3, label: t("address.label"), description: t("address.description") },
        { id: 4, label: t("inventory.label"), description: t("inventory.description") },
        { id: 5, label: t("openingHours.label"), description: t("openingHours.description") },
        { id: 6, label: t("paymentMethods.label"), description: t("paymentMethods.description") },
    ];
    return <GenericStepIndicator {...props} stepConfigs={stepConfigs} stepIcons={STEP_ICONS} />;
}
