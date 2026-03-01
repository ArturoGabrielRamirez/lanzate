"use client";

import { useContext } from "react";

import { BottomNavContext } from "@/features/global/contexts/bottom-nav-context";
import type { BottomNavContextValue } from "@/features/global/types/bottom-nav.types";

export function useBottomNav(): BottomNavContextValue {
  const context = useContext(BottomNavContext);
  if (!context) {
    throw new Error("useBottomNav must be used within a BottomNavProvider");
  }
  return context;
}
