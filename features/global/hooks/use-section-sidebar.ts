"use client";

import { useContext } from "react";

import { GLOBAL_ERROR_MESSAGES } from "@/features/global/constants/messages";
import { SectionSidebarContext } from "@/features/global/contexts/section-sidebar-context";
import type { SectionSidebarContextValue } from "@/features/global/types/section-sidebar.types";

export function useSectionSidebar(): SectionSidebarContextValue {
  const context = useContext(SectionSidebarContext);
  if (!context) {
    throw new Error(GLOBAL_ERROR_MESSAGES.HOOK_MISUSE_SECTION_SIDEBAR);
  }
  return context;
}
