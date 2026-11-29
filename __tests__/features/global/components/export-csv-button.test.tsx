/**
 * ExportCsvButton
 *
 * Covers:
 * - click calls onExport
 * - { error } shows toast.error and downloads nothing
 * - success downloads the CSV through a Blob + anchor and revokes the URL
 * - the button is disabled while the export runs
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, waitFor } from '@/__tests__/helpers/render-with-intl'
import { ExportCsvButton } from '@/features/global/components/export-csv-button/export-csv-button'
import messages from '@/messages/es.json'

const toastError = mock()
mock.module('sonner', () => ({ toast: { error: toastError, success: mock(), loading: mock() } }))

const createObjectURL = mock(() => 'blob:fake')
const revokeObjectURL = mock()
let anchorClick: ReturnType<typeof mock>
let originalClick: typeof HTMLAnchorElement.prototype.click
let downloadName: string | undefined

beforeEach(() => {
  toastError.mockClear()
  createObjectURL.mockClear()
  revokeObjectURL.mockClear()
  URL.createObjectURL = createObjectURL as unknown as typeof URL.createObjectURL
  URL.revokeObjectURL = revokeObjectURL as unknown as typeof URL.revokeObjectURL
  originalClick = HTMLAnchorElement.prototype.click
  downloadName = undefined
  anchorClick = mock(function (this: HTMLAnchorElement) {
    downloadName = this.download
  })
  HTMLAnchorElement.prototype.click = anchorClick as unknown as typeof originalClick
})

afterEach(() => {
  HTMLAnchorElement.prototype.click = originalClick
  cleanup()
})

describe('ExportCsvButton', () => {
  it('calls onExport on click and downloads the file', async () => {
    const onExport = mock(async () => ({ filename: 'a.csv', csv: 'x' }))
    const { getByRole } = render(<ExportCsvButton label="Exportar" onExport={onExport} />)
    fireEvent.click(getByRole('button', { name: /Exportar/ }))

    await waitFor(() => expect(anchorClick).toHaveBeenCalledTimes(1))
    expect(onExport).toHaveBeenCalledTimes(1)
    expect(downloadName).toBe('a.csv')
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:fake')
    expect(toastError).not.toHaveBeenCalled()
  })

  it('shows the error and downloads nothing', async () => {
    const onExport = mock(async () => ({ error: 'Demasiadas filas' }))
    const { getByRole } = render(<ExportCsvButton label="Exportar" onExport={onExport} />)
    fireEvent.click(getByRole('button', { name: /Exportar/ }))

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Demasiadas filas'))
    expect(createObjectURL).not.toHaveBeenCalled()
    expect(anchorClick).not.toHaveBeenCalled()
  })

  it('is disabled while the export runs', async () => {
    let finish: (value: { filename: string; csv: string }) => void = () => {}
    const onExport = mock(() => new Promise<{ filename: string; csv: string }>((resolve) => (finish = resolve)))
    const { getByRole } = render(<ExportCsvButton label="Exportar" onExport={onExport} />)
    const button = getByRole('button', { name: /Exportar/ }) as HTMLButtonElement
    fireEvent.click(button)

    await waitFor(() => expect(button.disabled).toBe(true))
    finish({ filename: 'a.csv', csv: 'x' })
    await waitFor(() => expect(button.disabled).toBe(false))
  })

  it('shows the unexpected-error text when onExport rejects and enables the button again', async () => {
    const onExport = mock(async () => {
      throw new Error('boom')
    })
    const { getByRole } = render(<ExportCsvButton label="Exportar" onExport={onExport} />)
    const button = getByRole('button', { name: /Exportar/ }) as HTMLButtonElement
    fireEvent.click(button)

    await waitFor(() => expect(toastError).toHaveBeenCalledWith(messages.global.errors.unexpected))
    expect(createObjectURL).not.toHaveBeenCalled()
    await waitFor(() => expect(button.disabled).toBe(false))
  })
})
