"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { useWatch } from "react-hook-form";

import type { Control, FieldValues } from "react-hook-form";

/**
 * Generic hook to sync React Hook Form values to context state
 *
 * Eliminates duplication: Every step repeats useEffect + useWatch pattern.
 * This hook consolidates the synchronization logic into a single reusable function.
 *
 * **IMPORTANT**: The callback parameters (onValuesChange, onValidationChange)
 * are intentionally excluded from useEffect dependencies to prevent infinite loops.
 * This is safe because:
 * 1. These callbacks should be stable (wrapped in useCallback in the provider)
 * 2. Even if they change, we only want effects to run when data/validation changes
 * 3. The underlying setters are always stable
 *
 * **Usage Warning**: While you CAN pass inline functions like
 * `(data) => setValues({ basicInfo: data })`, it's not necessary and creates
 * new instances on every render. The context callbacks are already stable.
 *
 * **Before (in each step component):**
 * ```typescript
 * const formValues = useWatch({ control });
 *
 * useEffect(() => {
 *   if (formValues) {
 *     setBasicInfo(formValues as CreateStoreBasicInfo);
 *   }
 * }, [formValues, setBasicInfo]);
 *
 * useEffect(() => {
 *   setStepValid(1, isValid);
 * }, [isValid, setStepValid]);
 * ```
 *
 * **After:**
 * ```typescript
 * useFormStepSync(control, isValid, 1, setBasicInfo, setStepValid);
 * ```
 *
 * @param control - React Hook Form control object
 * @param isValid - Current form validation state
 * @param stepNumber - The step number (1-indexed)
 * @param onValuesChange - Callback to update context with form values (should be stable)
 * @param onValidationChange - Callback to update step validation state (should be stable)
 *
 * @example
 * // Good: pass context callbacks directly
 * const { control, formState: { isValid } } = useForm<BasicInfo>();
 * const { setValues, setStepValid } = useCreateStoreContext();
 *
 * useFormStepSync(control, isValid, 1,
 *   useCallback((data) => setValues({ basicInfo: data }), [setValues]),
 *   setStepValid
 * );
 *
 * @example
 * // Also works (creates new function instance but doesn't cause issues):
 * useFormStepSync(control, isValid, 1,
 *   (data) => setValues({ basicInfo: data }),
 *   setStepValid
 * );
 */
export function useFormStepSync<
  TFieldValues extends FieldValues = FieldValues,
  TContext = unknown,
  TTransformedValues extends FieldValues | undefined = undefined,
>(
  control: Control<TFieldValues, TContext, TTransformedValues>,
  isValid: boolean,
  stepNumber: number,
  onValuesChange: (values: TFieldValues) => void,
  onValidationChange: (step: number, valid: boolean) => void
) {
  const formValues = useWatch({ control });

  // Stable refs — always hold the latest callback without being effect deps
  const onValuesChangeRef = useRef(onValuesChange);
  const onValidationChangeRef = useRef(onValidationChange);

  // Update refs on every render — moved to useLayoutEffect to fix React 19 render-phase error
  useLayoutEffect(() => {
    onValuesChangeRef.current = onValuesChange;
    onValidationChangeRef.current = onValidationChange;
  });

  // Sync form values to context
  useEffect(() => {
    if (formValues) {
      onValuesChangeRef.current(formValues as TFieldValues);
    }
     
  }, [formValues]);

  // Sync validation state
  useEffect(() => {
    onValidationChangeRef.current(stepNumber, isValid);
  }, [isValid, stepNumber]);
}
