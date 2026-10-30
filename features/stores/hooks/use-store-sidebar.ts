"use client";

import { useContext } from "react";

import { GLOBAL_ERROR_MESSAGES } from "@/features/global/constants/messages";
import { StoreSidebarContext } from "@/features/stores/contexts/store-sidebar-context";
import type { StoreSidebarContextValue } from "@/features/stores/types/store-sidebar.types";

export function useStoreSidebar(): StoreSidebarContextValue {
  const context = useContext(StoreSidebarContext);
  if (!context) {
    throw new Error(GLOBAL_ERROR_MESSAGES.HOOK_MISUSE_STORE_SIDEBAR);
  }
  return context;
}
