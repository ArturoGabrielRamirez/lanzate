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

export interface SectionSideNavRowProps {
  item: NavBtn
  /** The sidebar is an icon rail: labels fade out and show as a tooltip instead. */
  collapsed: boolean
}
