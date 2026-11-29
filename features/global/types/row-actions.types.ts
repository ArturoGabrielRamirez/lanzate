import type { ReactNode } from 'react'

export type RowActionKind = 'view' | 'edit' | 'copy' | 'duplicate' | 'custom'

export interface RowActionItem {
  key: string
  label: string
  icon: ReactNode
  /** Decides the position in the row: view, edit, copy, duplicate, then custom. Default 'custom'. */
  kind?: RowActionKind
  onSelect?: () => void
  /** With kind 'view' it renders the shared ViewDetailsButton (a link, without the locale prefix). */
  href?: string
  /** For kind 'copy': the text that goes to the clipboard. */
  copyValue?: string
  /** Destructive actions sort last and keep their destructive style in the mobile sheet. */
  destructive?: boolean
  disabled?: boolean
  /** Text of the tooltip while the action is disabled. */
  disabledReason?: string
  /** Key letter shown on the button (E, ⌫, ↵); the list's keyboard handler does the work. */
  shortcut?: string
  hidden?: boolean
}

export interface RowActionsProps {
  actions: RowActionItem[]
  /** aria-label of the "more actions" button and title of the phone sheet. */
  menuTitle: string
  menuDescription?: string
  /** When given, the shortcut badges show only on the selected row. */
  isSelected?: boolean
}

export interface RowActionButtonProps {
  action: RowActionItem
  /** Wraps the button in the shortcut badge: undefined means always, false means not on this row. */
  isSelected?: boolean
}

export interface RowActionMenuItemProps {
  action: RowActionItem
}
