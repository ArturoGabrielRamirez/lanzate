"use client";

import { useContext } from "react";

import { GLOBAL_ERROR_MESSAGES } from "@/features/global/constants/messages";
import { BottomNavContext } from "@/features/global/contexts/bottom-nav-context";
import type { BottomNavContextValue } from "@/features/global/types/bottom-nav.types";

export function useBottomNav(): BottomNavContextValue {
  const context = useContext(BottomNavContext);
  if (!context) {
    throw new Error(GLOBAL_ERROR_MESSAGES.HOOK_MISUSE_BOTTOM_NAV);
  }
  return context;
}
