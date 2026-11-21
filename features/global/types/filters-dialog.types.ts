import type { ReactNode } from 'react'

export interface FiltersDialogProps {
  /** Active filters, shown on the button and in the dialog's subtitle. */
  count: number
  /** Resets every filter to its default (the dialog closes after it). */
  onClear: () => void
  /** While the filtered results load: the footer buttons are disabled. */
  isPending?: boolean
  /** Controlled open state, for screens that open it from a keyboard shortcut. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Letter of the keyboard shortcut drawn on the button's corner. */
  shortcutLetter?: string
  /** The filters: one FiltersDialogField per filter. */
  children: ReactNode
}

export interface FiltersDialogFieldProps {
  label: string
  children: ReactNode
}
