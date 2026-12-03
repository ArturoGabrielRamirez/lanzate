import type { ReactNode } from "react"

export interface SettingsSectionCollapsible {
  expanded: boolean
  onToggle: () => void
}

export interface SettingsSectionProps {
  /** Short mono label of the data-plate strip (e.g. "DATOS — 01"). Already translated. */
  tag?: string
  /** Visible title of the section. */
  title: string
  /** One line that says what the section changes. */
  description?: string
  /** Right side of the strip: a status badge such as "Sin guardar". */
  status?: ReactNode
  /** Button next to the status in the strip (e.g. "Nuevo tema"). */
  action?: ReactNode
  /** Bottom area with the save button, shown only when there is something to do. */
  footer?: ReactNode
  /** Makes the section an accordion: a toggle in the strip, and the body (and footer) hide when collapsed. */
  collapsible?: SettingsSectionCollapsible
  /** Destructive screens (danger zone): the strip and the border take the destructive color. */
  destructive?: boolean
  children?: ReactNode
}
