import type { ReactNode, Dispatch, SetStateAction } from "react";

/**
 * Base context value that all multi-step form contexts share
 */
export interface BaseMultiStepFormContext<TValues> {
  /** Current form values */
  values: TValues;
  /** Update form values (partial merge) */
  setValues: (partial: Partial<TValues>) => void;
  /** Step validation state per step number */
  isStepValid: Record<number, boolean>;
  /** Set validation state for a specific step */
  setStepValid: (step: number, valid: boolean) => void;
  /** Check if a specific step is valid */
  checkStepValid: (step: number) => boolean;
  /** Current step number (1-indexed) */
  step: number;
  /** Set current step directly */
  setStep: Dispatch<SetStateAction<number>>;
  /** Navigate to next step */
  goToNextStep: () => void;
  /** Navigate to previous step */
  goToPrevStep: () => void;
  /** Whether can navigate to next step */
  canGoToNextStep: boolean;
  /** Whether can navigate to previous step */
  canGoToPrevStep: boolean;
  /** Total number of steps */
  totalSteps: number;
  /** Reset to initial values and step */
  reset: () => void;
}

/**
 * Dialog state extension for forms shown in dialogs
 */
export interface DialogState {
  /** Whether dialog is open */
  isOpen: boolean;
  /** Open the dialog */
  openDialog: () => void;
  /** Close the dialog */
  closeDialog: () => void;
}

/**
 * Submission state extension
 */
export interface SubmissionState {
  /** Whether form is currently submitting */
  isSubmitting: boolean;
  /** Set submitting state */
  setIsSubmitting: (value: boolean) => void;
}

/**
 * Complete multi-step form context with dialog and submission state
 */
export interface MultiStepFormContext<TValues>
  extends BaseMultiStepFormContext<TValues>,
    DialogState,
    SubmissionState {}

/**
 * Configuration for creating a multi-step form provider
 */
export interface CreateMultiStepFormProviderConfig<TValues> {
  /** Initial form values */
  initialValues: TValues;
  /** Total number of steps */
  totalSteps: number;
  /** Context display name for React DevTools */
  displayName: string;
}

/**
 * Props for the generated provider component
 */
export interface MultiStepFormProviderProps<TValues> {
  children: ReactNode;
  /** Override initial values */
  initialValues?: Partial<TValues>;
}

/**
 * Return type of the createMultiStepFormProvider factory
 */
export interface MultiStepFormProviderResult<TValues> {
  /** The Provider component to wrap your form */
  Provider: React.FC<MultiStepFormProviderProps<TValues>>;
  /** Hook to consume the context */
  useContext: () => MultiStepFormContext<TValues>;
  /** Context object for advanced use cases */
  Context: React.Context<MultiStepFormContext<TValues> | null>;
}

/**
 * Step setter function type for dynamic step updates
 */
export type StepSetter<T> = (data: Partial<T>) => void;

/**
 * Options for useMultiStepForm hook
 */
export interface UseMultiStepFormOptions<TValues> {
  /** Validation function called before advancing to next step */
  validateStep?: (step: number, values: TValues) => boolean | Promise<boolean>;
  /** Callback when validation fails */
  onValidationError?: (step: number) => void;
}

/**
 * Options for useOpenAtStep — opens a multi-step form's dialog on mount and,
 * when `initialStep` is a valid step number, jumps directly to it.
 */
export interface UseOpenAtStepOptions {
  /** Current dialog open state, from the multi-step form context */
  isOpen: boolean;
  /** Opens the dialog, from the multi-step form context */
  openDialog: () => void;
  /** Sets the current step, from the multi-step form context */
  setStep: Dispatch<SetStateAction<number>>;
  /** Step to jump to once the dialog opens (1-indexed). Ignored if out of range. */
  initialStep?: number;
  /** Total number of steps in the form, used to validate `initialStep` */
  totalSteps: number;
  /** Called when the dialog transitions from open to closed */
  onClose: () => void;
}

/**
 * Enhanced multi-step form context with additional utilities
 * Returned by useMultiStepForm hook
 */
export interface EnhancedMultiStepForm<TValues> extends MultiStepFormContext<TValues> {
  /** Advance to next step with validation */
  nextStepWithValidation: () => Promise<boolean>;
  /** Check if all steps up to current are valid */
  isFormProgressValid: boolean;
  /** Check if entire form is complete (all steps valid) */
  isFormComplete: boolean;
  /** Completion percentage based on validated steps */
  completionPercentage: number;
  /** Create a step-specific setter for a key in values */
  createStepSetter: <K extends keyof TValues>(
    key: K
  ) => (data: Partial<TValues[K]>) => void;
  /** Get a specific section of values */
  getStepValues: <K extends keyof TValues>(key: K) => TValues[K];
  /** Validate current step and mark it */
  validateCurrentStep: (isValid: boolean) => Promise<boolean>;
}
