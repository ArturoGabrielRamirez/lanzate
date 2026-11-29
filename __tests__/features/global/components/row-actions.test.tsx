/**
 * RowActions (the buttons at the end of a list row)
 *
 * Covers:
 * - the order is view, edit, copy, duplicate, custom, whatever order they come in
 * - a destructive action is not a loose button: it is inside the "more actions" menu
 * - a disabled action is disabled and its tooltip shows the reason
 * - a hidden action is not in the DOM
 * - every button has an aria-label
 * - every button, the menu one included, has the outline + icon-xs classes (never ghost)
 * - a click on the copy button does not bubble to the row
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { cleanup, fireEvent, render, waitFor } from '@/__tests__/helpers/render-with-intl'
import { RowActions } from '@/features/global/components/row-actions/row-actions'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import type { RowActionItem } from '@/features/global/types/row-actions.types'

afterEach(() => {
  cleanup()
})

const icon = <svg />

function renderActions(actions: RowActionItem[]) {
  return render(<RowActions actions={actions} menuTitle="Mas acciones" />)
}

function openMenu(getByRole: ReturnType<typeof render>['getByRole']) {
  const trigger = getByRole('button', { name: 'Mas acciones' })
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
}

describe('RowActions', () => {
  it('orders the buttons as view, edit, custom', () => {
    const { getAllByRole } = renderActions([
      { key: 'c', label: 'Custom', icon },
      { key: 'e', label: 'Editar', icon, kind: 'edit', onSelect: () => {} },
      { key: 'v', label: 'Ver', icon, kind: 'view', onSelect: () => {} },
    ])
    const labels = getAllByRole('button').map((b) => b.getAttribute('aria-label'))
    expect(labels).toEqual(['Ver', 'Editar', 'Custom'])
  })

  it('puts a destructive action inside the menu, not as a loose button', async () => {
    const { queryByRole, getByRole, findByRole } = renderActions([
      { key: 'e', label: 'Editar', icon, kind: 'edit', onSelect: () => {} },
      { key: 'd', label: 'Eliminar', icon, destructive: true, onSelect: () => {} },
    ])
    expect(queryByRole('button', { name: 'Eliminar' })).toBeNull()
    openMenu(getByRole)
    expect(await findByRole('menuitem', { name: 'Eliminar' })).toBeTruthy()
  })

  it('draws a disabled action disabled and its tooltip shows the reason', async () => {
    const { getByRole, findAllByText } = renderActions([
      { key: 'x', label: 'Duplicar', icon, kind: 'duplicate', disabled: true, disabledReason: 'No se puede ahora' },
    ])
    const button = getByRole('button', { name: 'Duplicar' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    fireEvent.focus(button)
    fireEvent.pointerMove(button)
    await waitFor(async () => {
      expect((await findAllByText('No se puede ahora')).length).toBeGreaterThan(0)
    })
  })

  it('does not render a hidden action', () => {
    const { queryByRole } = renderActions([
      { key: 'e', label: 'Editar', icon, kind: 'edit', onSelect: () => {} },
      { key: 'h', label: 'Oculta', icon, hidden: true },
    ])
    expect(queryByRole('button', { name: 'Oculta' })).toBeNull()
  })

  it('gives every button an aria-label', () => {
    const { getAllByRole } = renderActions([
      { key: 'e', label: 'Editar', icon, kind: 'edit', onSelect: () => {} },
      { key: 'c', label: 'Copiar', icon, kind: 'copy', copyValue: 'abc' },
      { key: 'd', label: 'Eliminar', icon, destructive: true },
    ])
    const buttons = getAllByRole('button')
    expect(buttons.length).toBe(3)
    for (const button of buttons) {
      expect(button.getAttribute('aria-label')).toBeTruthy()
    }
  })

  it('uses the outline icon-xs classes on every button, the menu one included', () => {
    const { getAllByRole } = renderActions([
      { key: 'e', label: 'Editar', icon, kind: 'edit', onSelect: () => {} },
      { key: 'c', label: 'Copiar', icon, kind: 'copy', copyValue: 'abc' },
      { key: 'd', label: 'Eliminar', icon, destructive: true },
    ])
    // The global Button adds its own radius and the outline look (border + primary text), so the
    // assertion uses the size class of icon-xs and the outline classes the Button adds
    for (const button of getAllByRole('button')) {
      const classes = button.className.split(/\s+/)
      for (const cls of ['size-6', 'border', 'border-primary', 'text-primary', 'bg-transparent']) {
        expect(classes).toContain(cls)
      }
      for (const cls of ['text-foreground', 'size-8', 'size-7']) expect(classes).not.toContain(cls)
    }
  })

  it('keeps a destructive action with a shortcut as a visible button with the keyboard hook', () => {
    const { getByRole, getAllByRole } = renderActions([
      { key: 'd', label: 'Eliminar', icon, destructive: true, shortcut: '⌫', onSelect: () => {} },
      { key: 'e', label: 'Editar', icon, kind: 'edit', onSelect: () => {} },
    ])
    const button = getByRole('button', { name: 'Eliminar' })
    expect(button.getAttribute('data-keyboard-delete')).toBe('true')
    // after the non-destructive buttons, and no menu button (nothing left for it)
    expect(getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Editar', 'Eliminar'])
  })

  it('keeps a destructive action without a shortcut only inside the menu', async () => {
    const { queryByRole, getByRole, findByRole } = renderActions([
      { key: 'd', label: 'Eliminar', icon, destructive: true, onSelect: () => {} },
      { key: 's', label: 'Borrar rapido', icon, destructive: true, shortcut: '⌫', onSelect: () => {} },
    ])
    expect(queryByRole('button', { name: 'Eliminar' })).toBeNull()
    expect(queryByRole('button', { name: 'Borrar rapido' })).toBeTruthy()
    openMenu(getByRole)
    expect(await findByRole('menuitem', { name: 'Eliminar' })).toBeTruthy()
    expect(queryByRole('menuitem', { name: 'Borrar rapido' })).toBeNull()
  })

  it('shows the shortcut badge of the visible destructive button when the row is selected', () => {
    useKeyboardShortcutsStore.setState({ hintMode: 'inline' })
    const { getByText } = render(
      <RowActions
        isSelected
        menuTitle="Mas acciones"
        actions={[{ key: 'd', label: 'Eliminar', icon, destructive: true, shortcut: '⌫', onSelect: () => {} }]}
      />,
    )
    expect(getByText('⌫')).toBeTruthy()
  })

  it('does not let a click on the copy button reach a clickable row', () => {
    let rowClicks = 0
    const { getByRole } = render(
      <div onClick={() => { rowClicks += 1 }}>
        <RowActions
          menuTitle="Mas acciones"
          actions={[{ key: 'c', label: 'Copiar', icon, kind: 'copy', copyValue: 'abc' }]}
        />
      </div>,
    )
    fireEvent.click(getByRole('button', { name: 'Copiar' }))
    expect(rowClicks).toBe(0)
  })
})

describe('RowActions menu items: the reason of a disabled action', () => {
  it('shows the reason as a visible line of a disabled menu item', async () => {
    const { getByRole, findByRole } = renderActions([
      { key: 'd', label: 'Desactivar', icon, destructive: true, disabled: true, disabledReason: 'Cerrá los lotes antes', onSelect: () => {} },
    ])
    openMenu(getByRole)
    const item = await findByRole('menuitem', { name: /Desactivar/ })
    expect(item.textContent).toContain('Cerrá los lotes antes')
    expect(item.getAttribute('title')).toBe('Cerrá los lotes antes')
  })

  it('shows no second line on an enabled menu item', async () => {
    const { getByRole, findByRole } = renderActions([
      { key: 'd', label: 'Eliminar', icon, destructive: true, disabledReason: 'No debería verse', onSelect: () => {} },
    ])
    openMenu(getByRole)
    const item = await findByRole('menuitem', { name: 'Eliminar' })
    expect(item.textContent).toBe('Eliminar')
  })
})
