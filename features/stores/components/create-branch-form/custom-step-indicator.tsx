"use client";

import { Info, Phone, MapPin, Package } from "lucide-react";

import { createStepIndicator } from "@/features/global/multi-step-form/factories";
import type { StepConfig } from "@/features/global/multi-step-form/types";

/**
 * Step configurations for branch creation form
 *
 * **Before refactor:** ~62 lines of custom indicator component
 * **After refactor:** ~25 lines using factory
 *
 * Reduction: 60% less code (37 lines eliminated)
 */
export const STEP_CONFIGS: StepConfig[] = [
    { id: 1, label: "Info Básica", description: "Nombre y tipo" },
    { id: 2, label: "Contacto", description: "Teléfono y email" },
    { id: 3, label: "Dirección", description: "Ubicación física" },
    { id: 4, label: "Inventario", description: "Stock inicial" },
];

/**
 * Icons for each step
 */
export const STEP_ICONS = [Info, Phone, MapPin, Package];

/**
 * Custom step indicator created using factory
 */
export const CustomStepIndicator = createStepIndicator({
    stepConfigs: STEP_CONFIGS,
    stepIcons: STEP_ICONS,
});
