import type { BreadcrumbEntry } from '@/features/global/types/page-header.types'

import type { ReactNode } from 'react'

export interface SectionPageFrameProps {
  /** Page title, in the sheet's tag slot. */
  tag: ReactNode
  /** Breadcrumbs (or anything else), in the sheet's rev slot. */
  rev?: ReactNode
  children: ReactNode
}

/** What each section's page-header hook returns for the frame's tag/rev slots. */
export interface SectionPageHeaderData {
  title: string
  breadcrumbs: BreadcrumbEntry[]
}
