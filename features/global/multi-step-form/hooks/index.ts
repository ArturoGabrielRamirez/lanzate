// Re-export existing global hooks for multi-step forms
export { useStep } from "@/features/global/hooks/use-step";
export { useMultiStepForm } from "@/features/global/hooks/use-multi-step-form";

// New generic hooks
export { useFormStepSync } from "@/features/global/multi-step-form/hooks/use-form-step-sync";
export { useStepValidation } from "@/features/global/multi-step-form/hooks/use-step-validation";
