/**
 * Multi-Step Form Library
 *
 * A comprehensive, reusable library for building multi-step forms.
 * Eliminates code duplication and provides standardized patterns.
 *
 * @example Quick Start
 * ```tsx
 * // 1. Create provider
 * import { createMultiStepFormProvider } from "@/features/global/multi-step-form";
 *
 * const { Provider, useContext } = createMultiStepFormProvider({
 *   initialValues: YOUR_INITIAL_VALUES,
 *   totalSteps: 3,
 *   displayName: 'YourForm',
 * });
 *
 * // 2. Create step indicator
 * import { createStepIndicator } from "@/features/global/multi-step-form";
 *
 * export const YourStepIndicator = createStepIndicator({
 *   stepConfigs: YOUR_CONFIGS,
 *   stepIcons: YOUR_ICONS,
 * });
 *
 * // 3. Use in step components
 * import { useFormStepSync } from "@/features/global/multi-step-form";
 *
 * export function YourStep() {
 *   const { control, formState: { isValid } } = useForm();
 *   const { setStepData, setStepValid } = useYourContext();
 *
 *   useFormStepSync(control, isValid, 1, setStepData, setStepValid);
 *   // ...
 * }
 * ```
 */

// Hooks
export * from "@/features/global/multi-step-form/hooks";

// Components
export * from "@/features/global/multi-step-form/components";

// Factories
export * from "@/features/global/multi-step-form/factories";

// Types
export * from "@/features/global/multi-step-form/types";
