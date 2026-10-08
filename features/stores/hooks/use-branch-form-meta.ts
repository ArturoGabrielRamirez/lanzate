import { useContext } from "react";

import { BranchFormMetaContext } from "@/features/stores/contexts/branch-form-meta-context";
import type { BranchFormMeta } from "@/features/stores/types/edit-branch-form.types";

/**
 * Hook to consume the BranchFormMetaContext.
 * 
 * Provides metadata about the branch form (e.g. if the main branch is locked).
 */
export function useBranchFormMeta(): BranchFormMeta {
    return useContext(BranchFormMetaContext);
}
