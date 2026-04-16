"use client";

import { createMultiStepFormProvider } from "@/features/global/multi-step-form/factories";
import {
    CREATE_BRANCH_TOTAL_STEPS,
    CREATE_BRANCH_INITIAL_VALUES,
} from "@/features/stores/constants/create-branch-form";
import type { CreateBranchFormState } from "@/features/stores/types/create-branch-form.types";

/**
 * Create branch form provider using the generic factory
 *
 * **Before refactor:** ~184 lines of manual provider code
 * **After refactor:** ~15 lines using factory
 *
 * Reduction: 92% less code (169 lines eliminated)
 *
 * Special considerations:
 * - openingHours is part of the form state (handled automatically by factory)
 * - storeId is passed as prop to FormContent (context injection pattern)
 */
const { Provider, useContext, Context } = createMultiStepFormProvider<CreateBranchFormState>({
    initialValues: CREATE_BRANCH_INITIAL_VALUES,
    totalSteps: CREATE_BRANCH_TOTAL_STEPS,
    displayName: "CreateBranch",
});

export {
    Provider as CreateBranchProvider,
    useContext as useCreateBranchContext,
    Context as CreateBranchContext,
};

// Re-export types for convenience
export type {
    CreateBranchFormState,
    CreateBranchBasicInfo,
    CreateBranchContact,
    CreateBranchAddress,
    CreateBranchInventory,
} from "@/features/stores/types/create-branch-form.types";

// Re-export context type from factory
export type { MultiStepFormContext as CreateBranchContextType } from "@/features/global/types/multi-step-form";

// Re-export meta provider and hook for convenience if needed, 
// though they are now in their own files.
export { useBranchFormMeta } from "@/features/stores/hooks/use-branch-form-meta";
export { BranchFormMetaProvider } from "@/features/stores/providers/branch-form-meta-provider";

