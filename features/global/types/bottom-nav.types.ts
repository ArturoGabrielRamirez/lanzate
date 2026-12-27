import type { FloatingNavConfig } from "@/features/global/types/floating-nav.types";

export type ScrollDirection = "up" | "down" | "idle";

export interface BottomNavProviderProps {
  children: React.ReactNode;
}

export interface BottomNavContextValue {
  /** When true, the floating bar is hidden (e.g. on full-screen pages like POS) */
  isHidden: boolean;
  setIsHidden: (hidden: boolean) => void;
  /** Floating toolbar (mobile nav). Resolved: overrideToolbarConfig ?? defaultToolbarConfig */
  toolbarConfig: FloatingNavConfig | null;
  /** Set by the private shell — always present while in private routes */
  setDefaultToolbarConfig: (config: FloatingNavConfig | null) => void;
  /** Set by sub-layouts (store) — overrides the default while mounted */
  setOverrideToolbarConfig: (config: FloatingNavConfig | null) => void;
}
