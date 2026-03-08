"use client";

import { Box, ImageIcon, Layers, Package, Settings } from "lucide-react";
import { useTranslations } from "next-intl";

import { GenericStepIndicator } from "@/features/global/multi-step-form/components/generic-step-indicator";
import type { StepConfig, StepIndicatorProps } from "@/features/global/multi-step-form/types/step-config";

const STEP_ICONS = [Box, ImageIcon, Layers, Package, Settings];

export function CustomStepIndicator(props: StepIndicatorProps) {
  const t = useTranslations("products.create.stepIndicator");
  const stepConfigs: StepConfig[] = [
    { id: 1, label: t("basicInfo.label"), description: t("basicInfo.description") },
    { id: 2, label: t("media.label"), description: t("media.description") },
    { id: 3, label: t("optionsVariants.label"), description: t("optionsVariants.description") },
    { id: 4, label: t("typeSpecific.label"), description: t("typeSpecific.description") },
    { id: 5, label: t("configurations.label"), description: t("configurations.description") },
  ];
  return <GenericStepIndicator {...props} stepConfigs={stepConfigs} stepIcons={STEP_ICONS} />;
}
