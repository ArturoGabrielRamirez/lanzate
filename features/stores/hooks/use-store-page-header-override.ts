"use client";

import { useContext } from "react";

import { GLOBAL_ERROR_MESSAGES } from "@/features/global/constants/messages";
import { StorePageHeaderOverrideContext } from "@/features/stores/contexts/store-page-header-override-context";
import type { StorePageHeaderOverrideContextValue } from "@/features/stores/types/store-page-header-override.types";

export function useStorePageHeaderOverride(): StorePageHeaderOverrideContextValue {
  const context = useContext(StorePageHeaderOverrideContext);
  if (!context) {
    throw new Error(GLOBAL_ERROR_MESSAGES.HOOK_MISUSE_STORE_PAGE_HEADER);
  }
  return context;
}
