"use client";

import { useMemo, useState } from "react";

import { BottomNavContext } from "@/features/global/contexts/bottom-nav-context";
import type {
  BottomNavConfig,
  BottomNavContextValue,
  BottomNavProviderProps,
} from "@/features/global/types/bottom-nav.types";
import type { FloatingNavConfig } from "@/features/global/types/floating-nav.types";

export function BottomNavProvider({ children }: BottomNavProviderProps) {
  const [defaultConfig, setDefaultConfig] = useState<BottomNavConfig | null>(
    null
  );
  const [overrideConfig, setOverrideConfig] = useState<BottomNavConfig | null>(
    null
  );
  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [isHidden, setIsHidden] = useState(false);
  const [defaultToolbarConfig, setDefaultToolbarConfig] = useState<FloatingNavConfig | null>(null);
  const [overrideToolbarConfig, setOverrideToolbarConfig] = useState<FloatingNavConfig | null>(null);

  const value: BottomNavContextValue = useMemo(
    () => ({
      config: overrideConfig ?? defaultConfig,
      setDefaultConfig,
      setOverrideConfig,
      isHidden,
      setIsHidden,
      activePanel,
      setActivePanel,
      toolbarConfig: overrideToolbarConfig ?? defaultToolbarConfig,
      setDefaultToolbarConfig,
      setOverrideToolbarConfig,
    }),
    [overrideConfig, defaultConfig, isHidden, activePanel, overrideToolbarConfig, defaultToolbarConfig]
  );

  return (
    <BottomNavContext.Provider value={value}>
      {children}
    </BottomNavContext.Provider>
  );
}
