"use client";

import { useEffect } from "react";

/**
 * Generic hook to sync step validation state to context
 *
 * This is a simpler version of useFormStepSync that only handles validation.
 * Use this when you only need to sync validation state without form values.
 *
 * **IMPORTANT**: The onValidationChange callback is intentionally excluded
 * from useEffect dependencies to prevent infinite loops.
 * See useFormStepSync.ts for detailed explanation.
 *
 * @param isValid - Current form validation state
 * @param stepNumber - The step number (1-indexed)
 * @param onValidationChange - Callback to update step validation state (should be stable)
 *
 * @example
 * const { formState: { isValid } } = useForm<BasicInfo>();
 * const { setStepValid } = useCreateStoreContext();
 *
 * useStepValidation(isValid, 1, setStepValid);
 */
export function useStepValidation(
  isValid: boolean,
  stepNumber: number,
  onValidationChange: (step: number, valid: boolean) => void
) {
  useEffect(() => {
    onValidationChange(stepNumber, isValid);
    // Note: onValidationChange is intentionally excluded from deps.
    // See useFormStepSync.ts for detailed explanation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isValid, stepNumber]);
}
