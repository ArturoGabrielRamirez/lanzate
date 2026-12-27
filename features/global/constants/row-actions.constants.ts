import type { ButtonProps } from '@/features/global/types/button.types'
import type { RowActionKind } from '@/features/global/types/row-actions.types'

/** The one look of every row button (actions, view details, expand, copy): outline and icon-xs. */
export const ROW_ACTION_BUTTON_VARIANT = 'outline' satisfies ButtonProps['variant']
export const ROW_ACTION_BUTTON_SIZE = 'icon-xs' satisfies ButtonProps['size']

/** Order of the kinds in a row; `custom` actions keep the order they were given in. */
export const ROW_ACTION_KIND_ORDER: readonly RowActionKind[] = ['view', 'edit', 'copy', 'duplicate', 'custom']

/** Attribute the list keyboard handlers look for to click the action of the selected row. */
export const ROW_ACTION_KEYBOARD_ATTRIBUTE: Partial<Record<RowActionKind, string>> = {
  view: 'data-keyboard-view',
  edit: 'data-keyboard-edit',
}
export const ROW_ACTION_DESTRUCTIVE_KEYBOARD_ATTRIBUTE = 'data-keyboard-delete'
