/**
 * PosNoSavedDataState Tests (offline stage 4, spec 4.6)
 *
 * The POS opened with no connection and nothing saved: the text ("connect once"), in Spanish and English; the retry
 * button runs `onRetry`, shows its loading state while it waits (and ignores a second click), and tells the person with a
 * toast when the server did not respond (`false`) or the retry threw; with an answer (`true`) it shows no toast.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { NextIntlClientProvider } from 'next-intl'

import { act, cleanup, fireEvent, render, waitFor } from '@/__tests__/helpers/render-with-intl'
import en from '@/messages/en.json'
import es from '@/messages/es.json'

const toastError = mock((_message: string) => {})
mock.module('sonner', () => ({ toast: { error: toastError, success: () => {}, warning: () => {} } }))

const { PosNoSavedDataState } = await import('@/features/offline/components/pos-no-saved-data-state')

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  toastError.mockClear()
})

afterEach(cleanup)

describe('PosNoSavedDataState', () => {
  it('es: the title, the "connect once" text and the retry button', () => {
    const view = render(<PosNoSavedDataState onRetry={async () => true} />)

    expect(view.getByText('Todavía no hay datos guardados')).toBeTruthy()
    expect(view.getByText(es.offline.pos.noDataDescription)).toBeTruthy()
    expect(view.getByRole('button', { name: 'Reintentar' })).toBeTruthy()
  })

  it('en: the same screen in English', () => {
    const view = render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="America/Argentina/Buenos_Aires">
        <PosNoSavedDataState onRetry={async () => true} />
      </NextIntlClientProvider>,
    )

    expect(view.getByText('There is no saved data yet')).toBeTruthy()
    expect(view.getByText(en.offline.pos.noDataDescription)).toBeTruthy()
    expect(view.getByRole('button', { name: 'Retry' })).toBeTruthy()
  })

  it('the retry that gets an answer (true) shows no toast and leaves the button usable', async () => {
    const onRetry = mock(async () => true)
    const view = render(<PosNoSavedDataState onRetry={onRetry} />)

    fireEvent.click(view.getByRole('button', { name: 'Reintentar' }))

    await waitFor(() => expect(onRetry).toHaveBeenCalledTimes(1))
    await waitFor(() => expect((view.getByRole('button', { name: 'Reintentar' }) as HTMLButtonElement).disabled).toBe(false))
    expect(toastError).not.toHaveBeenCalled()
  })

  it('no response (false): the error toast with "retryFailed"', async () => {
    const view = render(<PosNoSavedDataState onRetry={async () => false} />)

    fireEvent.click(view.getByRole('button', { name: 'Reintentar' }))

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1))
    expect(toastError).toHaveBeenCalledWith(es.offline.pos.retryFailed)
  })

  it('a retry that throws also shows the toast, and the button is usable again', async () => {
    const view = render(
      <PosNoSavedDataState
        onRetry={async () => {
          throw new Error('boom')
        }}
      />,
    )

    fireEvent.click(view.getByRole('button', { name: 'Reintentar' }))

    await waitFor(() => expect(toastError).toHaveBeenCalledWith(es.offline.pos.retryFailed))
    await waitFor(() => expect((view.getByRole('button', { name: 'Reintentar' }) as HTMLButtonElement).disabled).toBe(false))
  })

  it('while the retry waits the button is in its loading state (disabled): a second click does not retry again', async () => {
    const gate = deferred<boolean>()
    const onRetry = mock(() => gate.promise)
    const view = render(<PosNoSavedDataState onRetry={onRetry} />)
    const button = view.getByRole('button', { name: 'Reintentar' }) as HTMLButtonElement

    fireEvent.click(button)
    await waitFor(() => expect(button.disabled).toBe(true))
    fireEvent.click(button)
    expect(onRetry).toHaveBeenCalledTimes(1)

    await act(async () => { gate.resolve(true) })
    await waitFor(() => expect(button.disabled).toBe(false))
  })
})
