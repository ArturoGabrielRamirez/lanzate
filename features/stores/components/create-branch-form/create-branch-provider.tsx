"use client";

import { createContext, useContext as useReactContext, type ReactNode } from "react";

import { createMultiStepFormProvider } from "@/features/global/multi-step-form/factories";
import {
    CREATE_BRANCH_TOTAL_STEPS,
    CREATE_BRANCH_INITIAL_VALUES,
} from "@/features/stores/constants/create-branch-form";
import type { BranchFormMeta } from "@/features/stores/types/edit-branch-form.types";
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

/**
 * BranchFormMeta — lightweight context for optional edit-mode metadata.
 *
 * Consumed by branch form steps (e.g. BasicInfoStep) to adapt UI
 * without coupling them to the edit-specific provider.
 * Default value is safe for create mode (isMainLocked = false).
 */
const BranchFormMetaContext = createContext<BranchFormMeta>({ isMainLocked: false });

export function useBranchFormMeta(): BranchFormMeta {
    return useReactContext(BranchFormMetaContext);
}

export function BranchFormMetaProvider({
    isMainLocked,
    children,
}: BranchFormMeta & { children: ReactNode }) {
    return (
        <BranchFormMetaContext.Provider value={{ isMainLocked }}>
            {children}
        </BranchFormMetaContext.Provider>
    );
}
