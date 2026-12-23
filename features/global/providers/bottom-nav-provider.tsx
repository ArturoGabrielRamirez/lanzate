"use client";

import { useMemo, useState } from "react";

import { BottomNavContext } from "@/features/global/contexts/bottom-nav-context";
import type {
  BottomNavContextValue,
  BottomNavProviderProps,
} from "@/features/global/types/bottom-nav.types";
import type { FloatingNavConfig } from "@/features/global/types/floating-nav.types";

export function BottomNavProvider({ children }: BottomNavProviderProps) {
  const [isHidden, setIsHidden] = useState(false);
  const [defaultToolbarConfig, setDefaultToolbarConfig] = useState<FloatingNavConfig | null>(null);
  const [overrideToolbarConfig, setOverrideToolbarConfig] = useState<FloatingNavConfig | null>(null);

  const value: BottomNavContextValue = useMemo(
    () => ({
      isHidden,
      setIsHidden,
      toolbarConfig: overrideToolbarConfig ?? defaultToolbarConfig,
      setDefaultToolbarConfig,
      setOverrideToolbarConfig,
    }),
    [isHidden, overrideToolbarConfig, defaultToolbarConfig]
  );

  return (
    <BottomNavContext.Provider value={value}>
      {children}
    </BottomNavContext.Provider>
  );
}
