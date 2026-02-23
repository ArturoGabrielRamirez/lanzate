# Multi-Step Form Library

A comprehensive, reusable library for building multi-step forms in the application. This library eliminates code duplication and provides standardized patterns for creating forms with multiple steps.

## 📊 Impact

- **~700 lines of duplicated code eliminated** across 3 forms (stores, branches, products)
- **~90% reduction** in provider code (~160 lines → ~15 lines per form)
- **~75% reduction** in step indicator code (~60 lines → ~15 lines per form)
- **~87% reduction** in step sync boilerplate (~15 lines → ~2 lines per step)
- **New forms require 60% less code** (~200 vs ~500 lines)

## 🚀 Quick Start

### 1. Create a Provider

Create a provider for your multi-step form using the factory:

```typescript
// features/your-feature/components/your-form/your-form-provider.tsx
import { createMultiStepFormProvider } from "@/features/global/multi-step-form/factories";
import { YOUR_INITIAL_VALUES, YOUR_TOTAL_STEPS } from "@/features/your-feature/constants";
import type { YourFormState } from "@/features/your-feature/types";

const { Provider, useContext, Context } = createMultiStepFormProvider<YourFormState>({
  initialValues: YOUR_INITIAL_VALUES,
  totalSteps: YOUR_TOTAL_STEPS,
  displayName: "YourForm",
});

export {
  Provider as YourFormProvider,
  useContext as useYourFormContext,
  Context as YourFormContext,
};
```

### 2. Define Step Configurations

Create configurations for your step indicators:

```typescript
// features/your-feature/components/your-form/custom-step-indicator.tsx
import { Package, Image, Settings } from "lucide-react";
import { createStepIndicator } from "@/features/global/multi-step-form/factories";
import type { StepConfig } from "@/features/global/multi-step-form/types";

export const YOUR_STEP_CONFIGS: StepConfig[] = [
  { id: 1, label: "Basic", description: "Basic information" },
  { id: 2, label: "Media", description: "Images and files" },
  { id: 3, label: "Settings", description: "Configuration" },
];

export const YOUR_STEP_ICONS = [Package, Image, Settings];

export const CustomStepIndicator = createStepIndicator({
  stepConfigs: YOUR_STEP_CONFIGS,
  stepIcons: YOUR_STEP_ICONS,
});
```

### 3. Create Step Components

Use the `useFormStepSync` hook to automatically sync form values and validation:

```typescript
// features/your-feature/components/your-form/steps/basic-info-step.tsx
import { useForm, FormProvider } from "react-hook-form";
import { useFormStepSync } from "@/features/global/multi-step-form/hooks";
import { useYourFormContext } from "../your-form-provider";

export function BasicInfoStep() {
  const { values, setValues, setStepValid } = useYourFormContext();
  const methods = useForm({
    defaultValues: values.basicInfo,
    mode: "onChange",
  });

  const { control, formState: { isValid } } = methods;

  // Automatically sync form values and validation to context
  useFormStepSync(
    control,
    isValid,
    1, // step number
    (data) => setValues({ basicInfo: data }),
    setStepValid
  );

  return (
    <FormProvider {...methods}>
      {/* Your form fields here */}
    </FormProvider>
  );
}
```

### 4. Use in Your Application

Wrap your form with the provider and use the stepper component:

```typescript
import { YourFormProvider } from "./your-form-provider";
import { Stepper, Step } from "@/features/global/multi-step-form/components";
import { CustomStepIndicator } from "./custom-step-indicator";
import { BasicInfoStep, MediaStep, SettingsStep } from "./steps";

export function YourForm() {
  return (
    <YourFormProvider>
      <YourFormContent />
    </YourFormProvider>
  );
}

function YourFormContent() {
  const { step, setStep } = useYourFormContext();

  return (
    <Stepper
      currentStep={step}
      onStepChange={setStep}
      renderStepIndicator={(props) => <CustomStepIndicator {...props} />}
    >
      <Step><BasicInfoStep /></Step>
      <Step><MediaStep /></Step>
      <Step><SettingsStep /></Step>
    </Stepper>
  );
}
```

## 📚 API Reference

### Factories

#### `createMultiStepFormProvider<TValues>(config)`

Creates a provider, context, and hook for a multi-step form.

**Parameters:**
- `config.initialValues`: Initial form values
- `config.totalSteps`: Total number of steps
- `config.displayName`: Name for React DevTools

**Returns:**
- `Provider`: React component to wrap your form
- `useContext`: Hook to consume the context
- `Context`: React context object

**Context Properties:**
- `values`: Current form values
- `setValues(partial)`: Update form values (deep merge)
- `isStepValid`: Validation state per step
- `setStepValid(step, valid)`: Set step validation
- `checkStepValid(step)`: Check if step is valid
- `step`: Current step number (1-indexed)
- `setStep(step)`: Navigate to specific step
- `goToNextStep()`: Navigate to next step
- `goToPrevStep()`: Navigate to previous step
- `canGoToNextStep`: Whether next navigation is possible
- `canGoToPrevStep`: Whether previous navigation is possible
- `totalSteps`: Total number of steps
- `reset()`: Reset to initial state
- `isOpen`: Dialog open state
- `openDialog()`: Open the dialog
- `closeDialog()`: Close the dialog
- `isSubmitting`: Form submission state
- `setIsSubmitting(value)`: Set submission state

#### `createStepIndicator(config)`

Creates a step indicator component with custom icons and labels.

**Parameters:**
- `config.stepConfigs`: Array of `StepConfig` objects
- `config.stepIcons`: Array of Lucide icons

**Returns:** Configured step indicator component

### Hooks

#### `useFormStepSync(control, isValid, stepNumber, onValuesChange, onValidationChange)`

Automatically syncs React Hook Form values and validation to context.

**Parameters:**
- `control`: React Hook Form control object
- `isValid`: Current validation state
- `stepNumber`: Step number (1-indexed)
- `onValuesChange`: Callback to update context values
- `onValidationChange`: Callback to update validation

**Example:**
```typescript
useFormStepSync(
  control,
  isValid,
  1,
  (data) => setValues({ basicInfo: data }),
  setStepValid
);
```

#### `useStepValidation(isValid, stepNumber, onValidationChange)`

Syncs only validation state to context (simpler version of `useFormStepSync`).

**Parameters:**
- `isValid`: Current validation state
- `stepNumber`: Step number (1-indexed)
- `onValidationChange`: Callback to update validation

#### `useMultiStepForm(context, options)`

Enhanced hook providing additional utilities on top of base context.

**Parameters:**
- `context`: Multi-step form context
- `options.validateStep`: Custom validation function
- `options.onValidationError`: Validation error callback

**Returns:** All context properties plus:
- `nextStepWithValidation()`: Navigate with validation
- `isFormProgressValid`: Check if all previous steps are valid
- `isFormComplete`: Check if all steps are valid
- `completionPercentage`: Progress percentage
- `createStepSetter(key)`: Create step-specific setter
- `getStepValues(key)`: Get specific section values
- `validateCurrentStep(isValid)`: Validate and mark current step

### Types

#### `StepConfig`

```typescript
interface StepConfig {
  id: number;              // Step number (1-indexed)
  label: string;           // Display label
  description?: string;    // Optional description
}
```

#### `MultiStepFormContext<TValues>`

Generic context type for all multi-step forms. See `createMultiStepFormProvider` for properties.

## 🎯 Examples

### Example 1: Store Creation Form (3 Steps)

Location: `features/stores/components/create-store-form/`

**Provider:**
```typescript
const { Provider, useContext } = createMultiStepFormProvider<CreateStoreFormState>({
  initialValues: CREATE_STORE_INITIAL_VALUES,
  totalSteps: 3,
  displayName: "CreateStore",
});
```

**Step Indicator:**
```typescript
export const CustomStepIndicator = createStepIndicator({
  stepConfigs: [
    { id: 1, label: "Info Básica", description: "Nombre y url" },
    { id: 2, label: "Contacto", description: "Teléfono y email" },
    { id: 3, label: "Ajustes", description: "Configuración inicial" },
  ],
  stepIcons: [Info, Phone, Settings],
});
```

### Example 2: Product Creation Form (5 Steps)

Location: `features/products/components/create-form/`

**Provider:**
```typescript
const { Provider, useContext } = createMultiStepFormProvider<CreateProductFormState>({
  initialValues: CREATE_PRODUCT_INITIAL_VALUES,
  totalSteps: 5,
  displayName: "CreateProduct",
});
```

**Step Sync in Component:**
```typescript
useFormStepSync(
  control,
  isValid,
  3, // Variants step
  (data) => setValues({ optionsVariants: data }),
  setStepValid
);
```

### Example 3: Branch Creation Form (4 Steps)

Location: `features/stores/components/create-branch-form/`

Demonstrates handling special properties like `openingHours` and context injection (storeId).

## 🔧 Advanced Usage

### Custom Validation

```typescript
const form = useMultiStepForm(context, {
  validateStep: async (step, values) => {
    if (step === 1) {
      return await validateBasicInfo(values.basicInfo);
    }
    return true;
  },
  onValidationError: (step) => {
    toast.error(`Please complete step ${step}`);
  },
});

await form.nextStepWithValidation();
```

### Progress Tracking

```typescript
const { completionPercentage, isFormComplete } = useMultiStepForm(context);

return (
  <div>
    <ProgressBar value={completionPercentage} />
    {isFormComplete && <SubmitButton />}
  </div>
);
```

### Step-Specific Setters

```typescript
const { createStepSetter } = useMultiStepForm(context);

const setBasicInfo = createStepSetter('basicInfo');
setBasicInfo({ name: 'New Name' }); // Only updates basicInfo
```

## 🏗️ Architecture

### Separation of Concerns

```
multi-step-form/
├── hooks/           # Reusable hooks for form synchronization
├── components/      # Generic UI components
├── factories/       # Factory functions for creating providers
├── types/           # TypeScript type definitions
├── utils/           # Helper utilities
└── templates/       # Boilerplate templates
```

### Design Principles

1. **One Concept Per File**: Each file exports a single main concept
2. **Generic First**: Solve for the general case, not specific forms
3. **Progressive Enhancement**: Add complexity only when needed
4. **Type Safety**: Full TypeScript support with generic types
5. **Minimal Boilerplate**: Reduce repetitive code to minimum

## 🚧 Migration Guide

### From Custom Provider to Factory

**Before:**
```typescript
// ~160 lines of manual provider code
export function CreateStoreProvider({ children }) {
  const [values, setValues] = useState(initialValues);
  const [isStepValid, setIsStepValid] = useState({});
  // ... 150+ more lines
}
```

**After:**
```typescript
// ~15 lines using factory
const { Provider, useContext } = createMultiStepFormProvider({
  initialValues: CREATE_STORE_INITIAL_VALUES,
  totalSteps: 3,
  displayName: "CreateStore",
});

export { Provider as CreateStoreProvider, useContext as useCreateStoreContext };
```

### From Manual Sync to Hook

**Before:**
```typescript
const formValues = useWatch({ control });

useEffect(() => {
  if (formValues) {
    setBasicInfo(formValues);
  }
}, [formValues, setBasicInfo]);

useEffect(() => {
  setStepValid(1, isValid);
}, [isValid, setStepValid]);
```

**After:**
```typescript
useFormStepSync(
  control,
  isValid,
  1,
  (data) => setValues({ basicInfo: data }),
  setStepValid
);
```

### From Custom Indicator to Factory

**Before:**
```typescript
// ~60 lines of custom indicator
export function CustomStepIndicator({ step, currentStep, ... }) {
  const Icon = ICONS[step - 1];
  // ... 55+ more lines
}
```

**After:**
```typescript
// ~15 lines using factory
export const CustomStepIndicator = createStepIndicator({
  stepConfigs: STORE_STEP_CONFIGS,
  stepIcons: STORE_STEP_ICONS,
});
```

## 📝 Best Practices

1. **Use Factory for Providers**: Always use `createMultiStepFormProvider` instead of manual implementations
2. **Sync with Hooks**: Use `useFormStepSync` or `useStepValidation` for automatic synchronization
3. **Type Your State**: Define clear TypeScript interfaces for your form state
4. **Keep Steps Simple**: Each step should handle one logical section
5. **Validate Early**: Set validation rules in your schemas, not in components
6. **Handle Edge Cases**: Consider special properties (like `openingHours`) in your design
7. **Test Thoroughly**: Verify navigation, validation, and data persistence

## 🐛 Troubleshooting

### "Context must be used within Provider" Error

Make sure you wrap your form components with the provider:

```typescript
<YourFormProvider>
  <YourFormContent />
</YourFormProvider>
```

### Values Not Syncing

Ensure you're using `useFormStepSync` with the correct callbacks:

```typescript
useFormStepSync(
  control,
  isValid,
  stepNumber,
  (data) => setValues({ sectionName: data }), // ← Correct property name
  setStepValid
);
```

### Step Validation Not Working

Check that you're calling `setStepValid` in each step:

```typescript
useFormStepSync(control, isValid, 1, onValuesChange, setStepValid);
//                                                     ^^^^^^^^^^^
```

## 🚨 Common Pitfalls

### Infinite Re-Render Loops

**Issue**: "Maximum update depth exceeded" error when opening forms

**Cause**: While `useFormStepSync` is designed to work with inline callbacks, complex scenarios might still trigger issues if the context itself isn't properly memoized.

**Solution**: The library handles this internally. You can safely use inline callbacks:

```typescript
// This is safe - no need to wrap in useCallback
useFormStepSync(
  control,
  isValid,
  1,
  (data) => setValues({ basicInfo: data }),
  setStepValid
);
```

**Why it works**: The hook intentionally excludes callbacks from effect dependencies, only re-running when form data or validation actually changes.

**Technical Details**: The callbacks (`onValuesChange`, `onValidationChange`) are excluded from the `useEffect` dependency arrays in both `useFormStepSync` and `useStepValidation` hooks. This prevents infinite loops caused by inline function instances being created on every render. The underlying `setValues` and `setStepValid` functions from the context are always stable (wrapped in `useCallback`), so it's safe to exclude the wrapper callbacks from dependencies.

## 📖 Further Reading

- [Stepper Component Documentation](../components/stepper/README.md)
- [React Hook Form Documentation](https://react-hook-form.com/)
- [Form Best Practices](../../docs/forms.md)

## 🤝 Contributing

When adding new features:
1. Keep the library generic and reusable
2. Add TypeScript types for all exports
3. Update this README with examples
4. Test with at least 2 different forms
5. Document edge cases and limitations

## 📄 License

Internal use only - Part of the Lanzate project.

---

**Last Updated:** February 2026
**Maintained by:** Development Team
