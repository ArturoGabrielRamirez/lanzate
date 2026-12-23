import type { NavBtn } from '@/features/global/types/sidebar-nav.types'

export interface SectionSideNavProps {
  /** Name of the current section, shown in the sheet's tag slot. */
  sectionLabel: string
  /** First row ("Volver"). */
  backItem: NavBtn
  /** Sub-options of the current section. */
  sectionItems: NavBtn[]
  /** Rows under the separator (guide, help, docs, settings...). */
  footerItems: NavBtn[]
  /** Toggle's accessible name and tooltip, per state. */
  toggleLabels: {
    expand: string
    collapse: string
  }
}

export interface SectionSideNavGroupHeadingProps {
  /** Group label. Empty string = separator only. */
  label: string
  /** The sidebar is an icon rail: no text, only the thin line. */
  collapsed: boolean
  /** Thin line above the heading (false for the first row of the list). */
  showSeparator: boolean
}

export interface SectionSideNavRowProps {
  item: NavBtn
  /** The sidebar is an icon rail: labels fade out and show as a tooltip instead. */
  collapsed: boolean
}
