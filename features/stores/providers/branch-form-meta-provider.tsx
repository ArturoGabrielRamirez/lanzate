"use client";


import { BranchFormMetaContext } from "@/features/stores/contexts/branch-form-meta-context";
import type { BranchFormMeta } from "@/features/stores/types/edit-branch-form.types";

import type { ReactNode } from "react";

/**
 * Provider for branch form metadata.
 * 
 * Used to pass metadata (like isMainLocked) to form steps consistently
 * between create and edit flows.
 */
export function BranchFormMetaProvider({
    isMainLocked,
    isEditMode = false,
    children,
}: BranchFormMeta & { children: ReactNode }) {
    return (
        <BranchFormMetaContext.Provider value={{ isMainLocked, isEditMode }}>
            {children}
        </BranchFormMetaContext.Provider>
    );
}
