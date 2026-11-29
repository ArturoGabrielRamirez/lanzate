/**
 * RowActions on a phone (< 768px)
 *
 * Every action goes inside the bottom sheet there, so a `copy` action (which on desktop is a
 * CopyButton) has to copy its `copyValue` from the menu item itself, with the same toast feedback.
 *
 * Covers:
 * - selecting the copy item writes `copyValue` to the clipboard and shows the "copied" toast
 * - a disabled copy item does nothing
 * - a copy item without a value does nothing (and does not throw)
 * - `onSelect` of a non-copy item still runs
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, waitFor } from '@/__tests__/helpers/render-with-intl'
import type { RowActionItem } from '@/features/global/types/row-actions.types'

mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => true }))

const toastSuccess = mock((_message: string) => {})
mock.module('sonner', () => ({ toast: { success: toastSuccess, error: () => {} }, Toaster: () => null }))

const { RowActions } = await import('@/features/global/components/row-actions/row-actions')

const writeText = mock(async (_text: string) => {})

beforeEach(() => {
  writeText.mockClear()
  toastSuccess.mockClear()
  Object.defineProperty(globalThis.navigator, 'clipboard', { value: { writeText }, configurable: true })
})

afterEach(() => {
  cleanup()
})

const icon = <svg />

async function openSheet(actions: RowActionItem[]) {
  const utils = render(<RowActions actions={actions} menuTitle="Mas acciones" />)
  fireEvent.click(utils.getByRole('button', { name: 'Mas acciones' }))
  return utils
}

describe('RowActions copy action in the phone sheet', () => {
  it('copies the value to the clipboard and shows the copied toast when selected', async () => {
    const { findByText } = await openSheet([{ key: 'c', label: 'Copiar SKU', icon, kind: 'copy', copyValue: 'SKU-1' }])

    fireEvent.click(await findByText('Copiar SKU'))

    await waitFor(() => expect(writeText).toHaveBeenCalledWith('SKU-1'))
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(1))
    expect(toastSuccess.mock.calls[0][0]).toBe('Copiado al portapapeles')
  })

  it('does nothing when the copy item is disabled', async () => {
    const { findByText } = await openSheet([
      { key: 'c', label: 'Copiar SKU', icon, kind: 'copy', copyValue: 'SKU-1', disabled: true, disabledReason: 'Sin SKU' },
    ])

    fireEvent.click(await findByText('Copiar SKU'))
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(writeText).not.toHaveBeenCalled()
    expect(toastSuccess).not.toHaveBeenCalled()
  })

  it('does nothing when the copy item has no value', async () => {
    const { findByText } = await openSheet([{ key: 'c', label: 'Copiar SKU', icon, kind: 'copy' }])

    fireEvent.click(await findByText('Copiar SKU'))
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(writeText).not.toHaveBeenCalled()
  })

  it('still runs onSelect of a regular item', async () => {
    const onSelect = mock(() => {})
    const { findByText } = await openSheet([{ key: 'x', label: 'Custom', icon, onSelect }])

    fireEvent.click(await findByText('Custom'))

    await waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1))
    expect(writeText).not.toHaveBeenCalled()
  })
})
