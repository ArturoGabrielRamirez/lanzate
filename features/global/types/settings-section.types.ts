import type { ReactNode } from "react"

export interface SettingsSectionProps {
  /** Short mono label of the data-plate strip (e.g. "DATOS — 01"). Already translated. */
  tag: string
  /** Visible title of the section. */
  title: string
  /** One line that says what the section changes. */
  description?: string
  /** Right side of the strip: a status badge such as "Sin guardar". */
  status?: ReactNode
  /** Bottom area with the save button, shown only when there is something to do. */
  footer?: ReactNode
  children: ReactNode
}
