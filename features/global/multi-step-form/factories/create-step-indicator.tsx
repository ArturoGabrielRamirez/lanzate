"use client";


import { GenericStepIndicator } from "@/features/global/multi-step-form/components/generic-step-indicator";
import type { StepConfig, StepIndicatorProps } from "@/features/global/multi-step-form/types/step-config";

import type { LucideIcon } from "lucide-react";

/**
 * Configuration for creating a step indicator component
 */
export interface CreateStepIndicatorConfig {
  /** Array of step configurations (labels, descriptions) */
  stepConfigs: StepConfig[];
  /** Array of Lucide icons matching step order */
  stepIcons: LucideIcon[];
}

/**
 * Factory to create custom step indicator components
 *
 * This factory eliminates the need to manually create step indicator components
 * for each form. Just provide the configurations and icons, and get back a
 * ready-to-use component.
 *
 * **Before (manual implementation):**
 * ```tsx
 * // ~60 lines of code per form
 * export function CustomStepIndicator({ step, currentStep, ... }) {
 *   const Icon = STEP_ICONS[step - 1];
 *   const isActive = step === currentStep;
 *   // ... 50+ more lines
 * }
 * ```
 *
 * **After (using factory):**
 * ```tsx
 * // ~15 lines total
 * export const STORE_STEP_CONFIGS = [
 *   { id: 1, label: "Básico", description: "Información de la tienda" },
 *   { id: 2, label: "Contacto", description: "Datos de contacto" },
 *   { id: 3, label: "Configuración", description: "Ajustes iniciales" },
 * ];
 *
 * export const STORE_STEP_ICONS = [StoreIcon, PhoneIcon, SettingsIcon];
 *
 * export const CustomStepIndicator = createStepIndicator({
 *   stepConfigs: STORE_STEP_CONFIGS,
 *   stepIcons: STORE_STEP_ICONS,
 * });
 * ```
 *
 * @param config - Configuration object with step configs and icons
 * @returns A configured step indicator component
 *
 * @example
 * ```tsx
 * import { StoreIcon, PhoneIcon, SettingsIcon } from "lucide-react";
 * import { createStepIndicator } from "@/features/global/multi-step-form/factories";
 *
 * export const ProductStepIndicator = createStepIndicator({
 *   stepConfigs: PRODUCT_STEP_CONFIGS,
 *   stepIcons: PRODUCT_STEP_ICONS,
 * });
 *
 * // Use in your form:
 * <ProductStepIndicator
 *   step={1}
 *   currentStep={currentStep}
 *   onStepClick={setStep}
 * />
 * ```
 */
export function createStepIndicator(config: CreateStepIndicatorConfig) {
  const { stepConfigs, stepIcons } = config;

  // Return a configured component
  return function CustomStepIndicator(props: StepIndicatorProps) {
    return (
      <GenericStepIndicator
        {...props}
        stepConfigs={stepConfigs}
        stepIcons={stepIcons}
      />
    );
  };
}
