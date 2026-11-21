import type { ReactNode } from 'react'

export interface SectionTopNavItem {
  key: string
  label: string
  href: string
  active: boolean
  /** Digit shown as the inline shortcut hint (the hotkey itself lives in each section's shortcuts provider). */
  shortcut: string
  /** DOM id, for the onboarding tour steps that point at a tab. */
  id?: string
}

export interface SectionTopNavProps {
  items: SectionTopNavItem[]
  /**
   * Class that sets `--section-sidebar-w` on the bar (the same width class the
   * layout grid uses), so the seam corner mark follows the sidebar column.
   */
  sidebarWidthClassName: string
  /**
   * Whether the sidebar column is a BlueprintFrame sheet with corner marks of its
   * own. When false, the bar skips the left-edge mark and the sidebar's arm of the
   * seam, and only redraws the content sheet's marks. Defaults to true.
   */
  sidebarMarks?: boolean
  /** Optional content at the right end of the bar. */
  actions?: ReactNode
}
