import { createContext } from "react";

import type { BranchFormMeta } from "@/features/stores/types/edit-branch-form.types";

/**
 * Lightweight context for branch form metadata (like isMainLocked).
 */
export const BranchFormMetaContext = createContext<BranchFormMeta>({ isMainLocked: false, isEditMode: false });
