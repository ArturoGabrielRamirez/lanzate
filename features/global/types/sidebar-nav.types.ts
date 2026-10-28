import type * as React from 'react'

export interface NavBtn {
  icon: React.ReactNode
  label: string
  href?: string
  onClick?: () => void
  active?: boolean
  disabled?: boolean
  /** Keyboard shortcut key(s) shown as a corner badge when hint mode is active. */
  shortcut?: string[]
  /** Count badge shown as a small pill on the nav item icon. */
  badge?: number
  /** Optional DOM id — e.g. so the onboarding tour can target this specific instance */
  id?: string
}
