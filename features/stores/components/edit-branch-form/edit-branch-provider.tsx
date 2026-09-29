"use client";


import { createMultiStepFormProvider } from "@/features/global/multi-step-form/factories";
import { CreateBranchContext } from "@/features/stores/components/create-branch-form/create-branch-provider";
import {
    CREATE_BRANCH_TOTAL_STEPS,
    CREATE_BRANCH_INITIAL_VALUES,
} from "@/features/stores/constants/create-branch-form";
import { BranchFormMetaProvider } from "@/features/stores/providers/branch-form-meta-provider";
import type { CreateBranchFormState } from "@/features/stores/types/create-branch-form.types";

import type { ReactNode } from "react";

/**
 * Edit branch form provider — separate factory instance from CreateBranch.
 *
 * Uses the same factory and form state shape, but with displayName "EditBranch"
 * so DevTools show them distinctly.
 *
 * Accepts an `initialValues` prop (runtime override) to pre-populate the form
 * with an existing branch's data (via mapBranchToFormState).
 */
const { Provider, useContext, Context: EditBranchContext } =
    createMultiStepFormProvider<CreateBranchFormState>({
        initialValues: CREATE_BRANCH_INITIAL_VALUES,
        totalSteps: CREATE_BRANCH_TOTAL_STEPS,
        displayName: "EditBranch",
    });

export {
    Provider as EditBranchProvider,
    useContext as useEditBranchContext,
    EditBranchContext,
};

/**
 * EditToCreateBridge
 *
 * Re-publishes the EditBranch context value under CreateBranchContext so that
 * all step components (which call useCreateBranchContext) work unchanged in
 * the edit flow without any modifications.
 *
 * Also provides BranchFormMeta (e.g. isMainLocked) so steps can adapt their
 * UI for edit mode without knowing about the edit-specific provider.
 */
export function EditToCreateBridge({
    isMainLocked = false,
    children,
}: {
    isMainLocked?: boolean;
    children: ReactNode;
}) {
    const editCtx = useContext();
    return (
        <CreateBranchContext.Provider value={editCtx}>
            <BranchFormMetaProvider isMainLocked={isMainLocked} isEditMode>
                {children}
            </BranchFormMetaProvider>
        </CreateBranchContext.Provider>
    );
}
