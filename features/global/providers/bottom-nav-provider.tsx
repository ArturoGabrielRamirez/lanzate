"use client";

import { useMemo, useState } from "react";

import { BottomNavContext } from "@/features/global/contexts/bottom-nav-context";
import type {
  BottomNavConfig,
  BottomNavContextValue,
  BottomNavProviderProps,
} from "@/features/global/types/bottom-nav.types";

export function BottomNavProvider({ children }: BottomNavProviderProps) {
  const [defaultConfig, setDefaultConfig] = useState<BottomNavConfig | null>(
    null
  );
  const [overrideConfig, setOverrideConfig] = useState<BottomNavConfig | null>(
    null
  );
  const [activePanel, setActivePanel] = useState<string | null>(null);

  const value: BottomNavContextValue = useMemo(
    () => ({
      config: overrideConfig ?? defaultConfig,
      setDefaultConfig,
      setOverrideConfig,
      activePanel,
      setActivePanel,
    }),
    [overrideConfig, defaultConfig, activePanel]
  );

  return (
    <BottomNavContext.Provider value={value}>
      {children}
    </BottomNavContext.Provider>
  );
}
