"use client";

import { Image, Info, Phone, Settings } from "lucide-react";

import { createStepIndicator } from "@/features/global/multi-step-form/factories";
import type { StepConfig } from "@/features/global/multi-step-form/types";

/**
 * Step configurations for store creation form
 *
 * **Before refactor:** ~60 lines of custom indicator component
 * **After refactor:** ~15 lines using factory
 *
 * Reduction: 75% less code (45 lines eliminated)
 */
export const STORE_STEP_CONFIGS: StepConfig[] = [
    { id: 1, label: "Info Básica", description: "Nombre y url" },
    { id: 2, label: "Imágenes", description: "Logo y portada" },
    { id: 3, label: "Contacto", description: "Teléfono y email" },
    { id: 4, label: "Ajustes", description: "Configuración inicial" },
];

/**
 * Icons for each step
 */
export const STORE_STEP_ICONS = [Info, Image, Phone, Settings];

/**
 * Custom step indicator created using factory
 */
export const CustomStepIndicator = createStepIndicator({
    stepConfigs: STORE_STEP_CONFIGS,
    stepIcons: STORE_STEP_ICONS,
});
