import type { ReactNode } from "react";

/** A link inside a toolbar panel (first panel or a nested one). */
export interface FloatingNavLink {
  label: string;
  icon?: ReactNode;
  href?: string;
  active?: boolean;
  disabled?: boolean;
}

/** An entry of a toolbar menu's first panel: a link, or a group that opens a nested panel. */
export type FloatingNavMenuEntry =
  | ({ kind: "link" } & FloatingNavLink)
  | { kind: "submenu"; label: string; icon?: ReactNode; active?: boolean; items: FloatingNavLink[] };

interface FloatingNavOptionBase {
  /** Stable id; the option renders with the DOM id `bottom-nav-item-${id}` (onboarding targets). */
  id: string;
  label: string;
  icon: ReactNode;
  /** The current page belongs to this option. */
  active?: boolean;
}

/** A toolbar option: goes straight to a page, or opens a panel of links. */
export type FloatingNavOption =
  | (FloatingNavOptionBase & {
      kind: "link";
      href: string;
      /** Always drawn filled with the primary color (the POS shortcut). */
      highlight?: boolean;
    })
  | (FloatingNavOptionBase & { kind: "menu"; entries: FloatingNavMenuEntry[] });

export interface FloatingNavConfig {
  /** The options in order. Navi (the AI assistant) is always appended by the toolbar. */
  options: FloatingNavOption[];
}
