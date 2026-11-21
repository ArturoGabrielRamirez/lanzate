import type { ReactNode } from 'react'

export interface StoreSidebarContextValue {
  collapsed: boolean
  toggleCollapsed: () => void
}

export interface StoreSidebarLayoutProps {
  /** Read from the `store_sidebar_collapsed` cookie by the store layout. */
  initialCollapsed: boolean
  /**
   * Sticky store header, rendered right before the grid inside the same provider
   * so StoreTopNav (SectionTopNav) can follow the sidebar width (it draws the sheets' top corner
   * marks on its bottom rule).
   */
  header?: ReactNode
  children: ReactNode
}
