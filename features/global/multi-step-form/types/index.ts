// Re-export existing multi-step form types
export type {
  BaseMultiStepFormContext,
  MultiStepFormContext,
  CreateMultiStepFormProviderConfig,
  MultiStepFormProviderProps,
  MultiStepFormProviderResult,
  StepSetter,
  UseMultiStepFormOptions,
  DialogState,
  SubmissionState,
} from "@/features/global/types/multi-step-form";

// New types
export type {
  StepConfig,
  StepIndicatorProps,
  GenericStepIndicatorProps,
} from "@/features/global/multi-step-form/types/step-config";
