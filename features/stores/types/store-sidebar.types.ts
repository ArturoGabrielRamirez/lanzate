import type { ReactNode } from 'react'

export interface StoreSidebarContextValue {
  collapsed: boolean
  toggleCollapsed: () => void
}

export interface StoreSidebarLayoutProps {
  /** Read from the `store_sidebar_collapsed` cookie by the store layout. */
  initialCollapsed: boolean
  children: ReactNode
}
