import type { FloatingNavConfig } from "@/features/global/types/floating-nav.types";

import type { IconSvgElement } from "@hugeicons/react";


export type ScrollDirection = "up" | "down" | "idle";

export interface BottomNavPanelContent {
  key: string;
  content: React.ReactNode;
}

export interface BottomNavItem {
  id: string;
  icon: IconSvgElement;
  label: string;
  hideLabel?: boolean;
  href?: string;
  onClick?: () => void;
  panel?: BottomNavPanelContent;
  active?: boolean;
}

export interface BottomNavConfig {
  primaryItems: BottomNavItem[];
  secondaryItems?: BottomNavItem[];
}

export interface BottomNavSearchProps {
  isExpanded: boolean;
  onExpand: () => void;
  onCollapse: () => void;
}

export interface BottomNavPanelProps {
  activePanel: string | null;
  content: React.ReactNode | null;
}

export interface BottomNavItemProps {
  item: BottomNavItem;
  isActivePanel: boolean;
  onPanelToggle: (id: string) => void;
}

export interface BottomNavProviderProps {
  children: React.ReactNode;
}

export interface BottomNavContextValue {
  /** Resolved config: overrideConfig ?? defaultConfig */
  config: BottomNavConfig | null;
  /** Set by the private layout — always present while in private routes */
  setDefaultConfig: (config: BottomNavConfig | null) => void;
  /** Set by sub-layouts (store, etc.) — overrides default while mounted */
  setOverrideConfig: (config: BottomNavConfig | null) => void;
  /** When true, the bar is hidden regardless of config (e.g. on full-screen pages like POS) */
  isHidden: boolean;
  setIsHidden: (hidden: boolean) => void;
  activePanel: string | null;
  setActivePanel: (id: string | null) => void;
  /** Floating toolbar (mobile nav). Resolved: overrideToolbarConfig ?? defaultToolbarConfig */
  toolbarConfig: FloatingNavConfig | null;
  /** Set by the private shell — always present while in private routes */
  setDefaultToolbarConfig: (config: FloatingNavConfig | null) => void;
  /** Set by sub-layouts (store) — overrides the default while mounted */
  setOverrideToolbarConfig: (config: FloatingNavConfig | null) => void;
}
