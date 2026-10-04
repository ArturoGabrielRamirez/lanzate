import { createContext } from "react";

import type { BranchFormMeta } from "@/features/stores/types/edit-branch-form.types";

/**
 * Lightweight context for branch form metadata (like isEditMode).
 */
export const BranchFormMetaContext = createContext<BranchFormMeta>({ isEditMode: false });
