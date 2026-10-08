"use client";

import { createMultiStepFormProvider } from "@/features/global/multi-step-form/factories";
import {
    CREATE_STORE_TOTAL_STEPS,
    CREATE_STORE_INITIAL_VALUES,
} from "@/features/stores/constants/create-store-form";
import type { CreateStoreFormState } from "@/features/stores/types/create-store-form.types";

/**
 * Create store form provider using the generic factory
 *
 * **Before refactor:** ~160 lines of manual provider code
 * **After refactor:** ~15 lines using factory
 *
 * Reduction: 90% less code (145 lines eliminated)
 */
const { Provider, useContext, Context } = createMultiStepFormProvider<CreateStoreFormState>({
    initialValues: CREATE_STORE_INITIAL_VALUES,
    totalSteps: CREATE_STORE_TOTAL_STEPS,
    displayName: "CreateStore",
});

export { Provider as CreateStoreProvider, useContext as useCreateStoreContext, Context as CreateStoreContext };

// Re-export types for convenience
export type {
    CreateStoreFormState,
    CreateStoreBasicInfo,
    CreateStoreContact,
    CreateStoreSettings,
} from "@/features/stores/types/create-store-form.types";

// Re-export context type from factory
export type { MultiStepFormContext as CreateStoreContextType } from "@/features/global/types/multi-step-form";
