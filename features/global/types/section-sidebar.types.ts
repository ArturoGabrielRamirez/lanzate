import type { ReactNode } from 'react'

export interface SectionSidebarContextValue {
  collapsed: boolean
  toggleCollapsed: () => void
  /**
   * Class that sets `--section-sidebar-w` for the current state. The grid uses it
   * for its sidebar column and SectionTopNav for the seam corner mark.
   */
  sidebarWidthClassName: string
}

export interface SectionSidebarLayoutProps {
  /** Read from the sidebar cookie (SECTION_SIDEBAR_COOKIE_NAME) by the section's layout. */
  initialCollapsed: boolean
  /**
   * Sticky section header, rendered right before the grid inside the same provider
   * so SectionTopNav can follow the sidebar width (it draws the sheets' top corner
   * marks on its bottom rule).
   */
  header?: ReactNode
  children: ReactNode
}
