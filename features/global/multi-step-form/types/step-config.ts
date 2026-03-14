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
 * Simple step configuration for multi-step forms
 * Simplified version focused on form steps rather than complex stepper UI
 */
export interface StepConfig {
  /** Step number (1-indexed) */
  id: number;
  /** Display label for the step */
  label: string;
  /** Optional description shown below label */
  description?: string;
}

/**
 * Props for step indicator components
 */
export interface StepIndicatorProps {
  /** Current step number (1-indexed) */
  step: number;
  /** Active step number */
  currentStep: number;
  /** Callback when step is clicked */
  onStepClick?: (step: number) => void;
  /** Whether the indicator is disabled */
  disabled?: boolean;
}

/**
 * Props for generic step indicator with configurations
 */
export interface GenericStepIndicatorProps extends StepIndicatorProps {
  /** Array of step configurations */
  stepConfigs: StepConfig[];
  /** Array of Lucide icons for each step */
  stepIcons: LucideIcon[];
}
