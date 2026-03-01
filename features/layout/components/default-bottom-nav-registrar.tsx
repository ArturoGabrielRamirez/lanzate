"use client";

import { useEffect } from "react";

import { useBottomNav } from "@/features/global/hooks/use-bottom-nav";
import { defaultBottomNavConfig } from "@/features/layout/constants/bottom-nav-default.config";

export function DefaultBottomNavRegistrar() {
  const { setDefaultConfig } = useBottomNav();

  useEffect(() => {
    setDefaultConfig(defaultBottomNavConfig);
    return () => setDefaultConfig(null);
  }, [setDefaultConfig]);

  return null;
}
