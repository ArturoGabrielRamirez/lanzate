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
  /** Optional content at the right end of the bar. */
  actions?: ReactNode
}
