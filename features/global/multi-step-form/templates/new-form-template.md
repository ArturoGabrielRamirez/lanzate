# Template: Creating a New Multi-Step Form

This template provides boilerplate code and step-by-step instructions for creating a new multi-step form using the generic library.

## Estimated Time
- **Simple form (3 steps):** ~2-3 hours
- **Complex form (5+ steps):** ~4-6 hours

## Prerequisites

1. Define your form state structure
2. Create validation schemas
3. Design your steps flow

## Step-by-Step Guide

### 1. Define Types

**File:** `features/your-feature/types/your-form.types.ts`

```typescript
/**
 * Step 1: Basic Info
 */
export interface YourFormBasicInfo {
  name: string;
  description?: string;
  // ... other fields
}

/**
 * Step 2: Details
 */
export interface YourFormDetails {
  field1: string;
  field2: number;
  // ... other fields
}

/**
 * Complete Form State
 */
export interface YourFormState {
  basicInfo: YourFormBasicInfo;
  details: YourFormDetails;
  // ... other sections
}

// Re-export context types from factory
export type {
  MultiStepFormContext as YourFormContextType,
  MultiStepFormProviderProps as YourFormProviderProps,
} from "@/features/global/types/multi-step-form";
```

### 2. Define Constants

**File:** `features/your-feature/constants/your-form.ts`

```typescript
import type { YourFormState } from "../types/your-form.types";

/**
 * Total number of steps
 */
export const YOUR_FORM_TOTAL_STEPS = 3;

/**
 * Initial values for the form
 */
export const YOUR_FORM_INITIAL_VALUES: YourFormState = {
  basicInfo: {
    name: "",
    description: "",
  },
  details: {
    field1: "",
    field2: 0,
  },
  // ... other sections
};
```

### 3. Create Validation Schemas

**File:** `features/your-feature/schemas/your-form.schema.ts`

```typescript
import * as yup from "yup";

export function createBasicInfoSchema(t: (key: string) => string) {
  return yup.object({
    name: yup
      .string()
      .required(t("errors.validation.required"))
      .min(2, t("errors.validation.minLength"))
      .max(100, t("errors.validation.maxLength")),
    description: yup.string().max(500),
  });
}

export function createDetailsSchema(t: (key: string) => string) {
  return yup.object({
    field1: yup.string().required(t("errors.validation.required")),
    field2: yup.number().required(t("errors.validation.required")).min(0),
  });
}

// Multi-step combined schema (if needed for final validation)
export function createYourFormSchema(t: (key: string) => string) {
  return createBasicInfoSchema(t).concat(createDetailsSchema(t));
}
```

### 4. Create Provider

**File:** `features/your-feature/components/your-form/your-form-provider.tsx`

```typescript
"use client";

import { createMultiStepFormProvider } from "@/features/global/multi-step-form/factories";
import {
  YOUR_FORM_TOTAL_STEPS,
  YOUR_FORM_INITIAL_VALUES,
} from "@/features/your-feature/constants/your-form";
import type { YourFormState } from "@/features/your-feature/types/your-form.types";

/**
 * Your form provider using the generic factory
 */
const { Provider, useContext, Context } = createMultiStepFormProvider<YourFormState>({
  initialValues: YOUR_FORM_INITIAL_VALUES,
  totalSteps: YOUR_FORM_TOTAL_STEPS,
  displayName: "YourForm",
});

export {
  Provider as YourFormProvider,
  useContext as useYourFormContext,
  Context as YourFormContext,
};

// Re-export types
export type {
  YourFormState,
  YourFormBasicInfo,
  YourFormDetails,
} from "@/features/your-feature/types/your-form.types";

export type { MultiStepFormContext as YourFormContextType } from "@/features/global/types/multi-step-form";
```

### 5. Create Step Indicator

**File:** `features/your-feature/components/your-form/custom-step-indicator.tsx`

```typescript
"use client";

import { Info, FileText, Settings } from "lucide-react"; // Choose your icons
import { createStepIndicator } from "@/features/global/multi-step-form/factories";
import type { StepConfig } from "@/features/global/multi-step-form/types";

/**
 * Step configurations for your form
 */
export const YOUR_STEP_CONFIGS: StepConfig[] = [
  { id: 1, label: "Basic", description: "Basic information" },
  { id: 2, label: "Details", description: "Detailed info" },
  { id: 3, label: "Settings", description: "Configuration" },
];

/**
 * Icons for each step
 */
export const YOUR_STEP_ICONS = [Info, FileText, Settings];

/**
 * Custom step indicator
 */
export const CustomStepIndicator = createStepIndicator({
  stepConfigs: YOUR_STEP_CONFIGS,
  stepIcons: YOUR_STEP_ICONS,
});
```

### 6. Create Step Components

**File:** `features/your-feature/components/your-form/steps/basic-info-step.tsx`

```typescript
"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useTranslations } from "next-intl";
import { useForm, FormProvider } from "react-hook-form";

import { InputField } from "@/features/global/components/form";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { useYourFormContext } from "../your-form-provider";
import { createBasicInfoSchema } from "@/features/your-feature/schemas/your-form.schema";
import type { YourFormBasicInfo } from "@/features/your-feature/types/your-form.types";
import type { Resolver } from "react-hook-form";

/**
 * BasicInfoStep - Step 1 of your form
 */
export function BasicInfoStep() {
  const t = useTranslations();
  const { values, setValues, setStepValid } = useYourFormContext();
  const { basicInfo } = values;

  const schema = createBasicInfoSchema((key) => t(key));

  const methods = useForm<YourFormBasicInfo>({
    resolver: yupResolver(schema) as Resolver<YourFormBasicInfo>,
    defaultValues: basicInfo,
    mode: "onChange",
  });

  const { control, formState: { isValid } } = methods;

  // Automatically sync form values and validation to context
  useFormStepSync(
    control,
    isValid,
    1,
    (data) => setValues({ basicInfo: data }),
    setStepValid
  );

  return (
    <FormProvider {...methods}>
      <div className="space-y-6">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold">Basic Information</h2>
          <p className="text-sm text-muted-foreground">
            Enter the basic details for your form
          </p>
        </div>

        <div className="space-y-4">
          <InputField
            name="name"
            label="Name"
            placeholder="Enter name"
            isRequired
          />

          <InputField
            name="description"
            label="Description"
            placeholder="Optional description"
            as="textarea"
            rows={3}
          />
        </div>
      </div>
    </FormProvider>
  );
}
```

**Repeat for other steps (details-step.tsx, settings-step.tsx, etc.)**

### 7. Create Step Index

**File:** `features/your-feature/components/your-form/steps/index.ts`

```typescript
export { BasicInfoStep } from "./basic-info-step";
export { DetailsStep } from "./details-step";
export { SettingsStep } from "./settings-step";
```

### 8. Create Form Content

**File:** `features/your-feature/components/your-form/your-form-content.tsx`

```typescript
"use client";

import { useTranslations } from "next-intl";
import { startTransition, useCallback } from "react";
import { toast } from "sonner";

import { DialogContent, DialogHeader, DialogTitle } from "@/features/global/components/dialog/dialog";
import { Stepper, Step } from "@/features/global/components/stepper";
import { yourFormAction } from "@/features/your-feature/actions/your-form.action";
import { useYourFormContext } from "./your-form-provider";
import { CustomStepIndicator, YOUR_STEP_CONFIGS } from "./custom-step-indicator";
import { BasicInfoStep, DetailsStep, SettingsStep } from "./steps";

/**
 * YourFormContent - Form content for the dialog
 */
export function YourFormContent() {
  const t = useTranslations();
  const {
    step,
    setStep,
    isStepValid,
    closeDialog,
    reset,
    setIsSubmitting,
    isSubmitting,
    values,
  } = useYourFormContext();

  /**
   * Validate all steps before submission
   */
  const validateAllSteps = useCallback((): boolean => {
    if (!isStepValid[1]) {
      toast.error("Please complete basic information");
      setStep(1);
      return false;
    }
    if (!isStepValid[2]) {
      toast.error("Please complete details");
      setStep(2);
      return false;
    }
    return true;
  }, [isStepValid, setStep]);

  /**
   * Handle form completion
   */
  const handleComplete = useCallback(async () => {
    if (!validateAllSteps()) return;

    setIsSubmitting(true);

    startTransition(async () => {
      try {
        const result = await yourFormAction({
          ...values.basicInfo,
          ...values.details,
          // ... transform data as needed
        });

        if (result.hasError) {
          toast.error(result.message || "An error occurred");
          return;
        }

        toast.success("Created successfully!");
        closeDialog();
        reset();
      } catch (error) {
        console.error("Error:", error);
        toast.error("An error occurred");
      } finally {
        setIsSubmitting(false);
      }
    });
  }, [values, setIsSubmitting, closeDialog, reset, validateAllSteps]);

  return (
    <DialogContent size="lg">
      <DialogHeader>
        <DialogTitle>Create Your Form</DialogTitle>
      </DialogHeader>

      <Stepper
        currentStep={step}
        onStepChange={setStep}
        onFinalStepCompleted={handleComplete}
        onExitFlow={closeDialog}
        steps={YOUR_STEP_CONFIGS}
        renderStepIndicator={(props) => <CustomStepIndicator {...props} />}
        stepValidation={isStepValid}
        showNavigation
        navigationConfig={{
          backButtonText: "Back",
          nextButtonText: "Next",
          completeButtonText: isSubmitting ? "Creating..." : "Create",
        }}
      >
        <Step><BasicInfoStep /></Step>
        <Step><DetailsStep /></Step>
        <Step><SettingsStep /></Step>
      </Stepper>
    </DialogContent>
  );
}
```

### 9. Create Main Form Component

**File:** `features/your-feature/components/your-form/index.tsx`

```typescript
"use client";

import { Dialog } from "@/features/global/components/dialog/dialog";
import { YourFormProvider, useYourFormContext } from "./your-form-provider";
import { YourFormContent } from "./your-form-content";

/**
 * YourForm - Complete form with provider and dialog
 */
export function YourForm() {
  return (
    <YourFormProvider>
      <YourFormDialog />
    </YourFormProvider>
  );
}

function YourFormDialog() {
  const { isOpen, closeDialog } = useYourFormContext();

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeDialog()}>
      <YourFormContent />
    </Dialog>
  );
}
```

### 10. Create Trigger Button

**File:** `features/your-feature/components/your-form-button.tsx`

```typescript
"use client";

import { Button } from "@/features/shadcn/components/ui/button";
import { PlusIcon } from "lucide-react";
import { useYourFormContext } from "./your-form/your-form-provider";

export function YourFormButton() {
  const { openDialog } = useYourFormContext();

  return (
    <Button onClick={openDialog}>
      <PlusIcon className="h-4 w-4 mr-2" />
      Create New
    </Button>
  );
}
```

## Checklist

- [ ] Types defined (`your-form.types.ts`)
- [ ] Constants created (`your-form.ts`)
- [ ] Validation schemas created (`your-form.schema.ts`)
- [ ] Provider created using factory (`your-form-provider.tsx`)
- [ ] Step indicator configured (`custom-step-indicator.tsx`)
- [ ] All step components created (one per step)
- [ ] Form content component created (`your-form-content.tsx`)
- [ ] Main form component created (`index.tsx`)
- [ ] Trigger button created (`your-form-button.tsx`)
- [ ] Server action created (if needed)
- [ ] Translations added to i18n files
- [ ] Form tested (navigation, validation, submission)

## File Structure

```
features/your-feature/
├── types/
│   └── your-form.types.ts
├── constants/
│   └── your-form.ts
├── schemas/
│   └── your-form.schema.ts
├── actions/
│   └── your-form.action.ts
├── components/
│   ├── your-form/
│   │   ├── index.tsx
│   │   ├── your-form-provider.tsx
│   │   ├── your-form-content.tsx
│   │   ├── custom-step-indicator.tsx
│   │   └── steps/
│   │       ├── index.ts
│   │       ├── basic-info-step.tsx
│   │       ├── details-step.tsx
│   │       └── settings-step.tsx
│   └── your-form-button.tsx
```

## Code Metrics

For a 3-step form:
- **Total lines:** ~200 lines
- **Provider:** ~15 lines (using factory)
- **Step indicator:** ~15 lines (using factory)
- **Each step:** ~40-50 lines (using hook)
- **Form content:** ~80-100 lines

Compare to manual implementation: ~500 lines

**Savings: 60% less code!**

## Tips

1. **Start Simple:** Begin with 2-3 steps, add more later
2. **Reuse Patterns:** Look at existing forms for reference
3. **Test Early:** Test navigation after each step is created
4. **Type Everything:** Use TypeScript for better DX and safety
5. **Use i18n:** Even if single language now, plan for future
6. **Validate Properly:** Use Yup schemas, not manual validation
7. **Handle Errors:** Add proper error handling and messages

## Common Mistakes

1. ❌ Not calling `useFormStepSync` in every step
2. ❌ Forgetting to wrap with Provider
3. ❌ Using wrong step numbers (must be 1-indexed)
4. ❌ Not defining validation schemas
5. ❌ Hardcoding strings instead of using i18n
6. ❌ Creating new providers manually instead of using factory

## Need Help?

- Check existing implementations in `features/stores` or `features/products`
- Read the [Multi-Step Form README](../README.md)
- Ask the team for code review

---

Happy coding! 🚀
