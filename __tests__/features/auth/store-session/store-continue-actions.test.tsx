/**
 * Store Continue Actions Tests
 *
 * "Use another account" of the "Continue as..." screen. Only what has logic:
 * the warning is always there, a good logout navigates with `replace` to the
 * address the server built (and stays loading), a failed one shows the error
 * toast and does not navigate, and the button is in loading state while the
 * action runs. The server action and the toast are mocked.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl'

type ActionResult = { hasError: boolean; message: string; payload: null }

const LOGIN_URL = 'http://localhost:3000/es/login?redirect=http%3A%2F%2Flocalhost%3A3000%2Fissue'

const handleSwitchAccountLogoutAction = mock(async (): Promise<ActionResult> => ({ hasError: false, message: 'ok', payload: null }))
const toastError = mock((_message: string) => {})

mock.module('@/features/auth/actions', () =>
  mockBarrelExports('features/auth/actions/index.ts', { handleSwitchAccountLogoutAction }),
)
mock.module('sonner', () => ({ toast: { error: toastError, success: mock(() => {}) } }))

const { StoreContinueActions } = await import('@/features/auth/components/store-continue-actions')

const replace = mock((_url: string) => {})
const realLocation = Object.getOwnPropertyDescriptor(window, 'location')

beforeEach(() => {
  handleSwitchAccountLogoutAction.mockReset()
  handleSwitchAccountLogoutAction.mockImplementation(async () => ({ hasError: false, message: 'ok', payload: null }))
  toastError.mockClear()
  replace.mockClear()
  Object.defineProperty(window, 'location', { value: { replace }, writable: true, configurable: true })
})

afterEach(() => {
  cleanup()
  if (realLocation) Object.defineProperty(window, 'location', realLocation)
})

function renderActions() {
  return render(<StoreContinueActions loginUrl={LOGIN_URL} storeName="Tienda de prueba" />)
}

function useOtherAccountButton(): HTMLButtonElement {
  return screen.getByRole('button', { name: 'Usar otra cuenta' }) as HTMLButtonElement
}

describe('StoreContinueActions', () => {
  it('shows the warning with the store name, and the button idle', () => {
    renderActions()
    expect(screen.getByRole('status').textContent).toContain('Tienda de prueba')
    expect(screen.getByRole('status').textContent).toContain('en este navegador')
    expect(useOtherAccountButton().disabled).toBe(false)
    expect(handleSwitchAccountLogoutAction).not.toHaveBeenCalled()
  })

  it('does nothing until the button is tapped (no logout on render)', () => {
    renderActions()
    expect(handleSwitchAccountLogoutAction).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('a good logout: calls the action with no arguments and replaces the page with the login address', async () => {
    renderActions()
    fireEvent.click(useOtherAccountButton())

    await waitFor(() => expect(replace).toHaveBeenCalledTimes(1))
    expect(replace).toHaveBeenCalledWith(LOGIN_URL)
    expect(handleSwitchAccountLogoutAction).toHaveBeenCalledTimes(1)
    expect(handleSwitchAccountLogoutAction.mock.calls[0]).toEqual([])
    expect(toastError).not.toHaveBeenCalled()
  })

  it('after a good logout the button stays disabled (loading) until the page is replaced', async () => {
    renderActions()
    fireEvent.click(useOtherAccountButton())
    await waitFor(() => expect(replace).toHaveBeenCalled())
    await waitFor(() => expect(useOtherAccountButton().disabled).toBe(true))
  })

  it('while the action runs the button is disabled, and a second tap does not call it twice', async () => {
    let finish: (value: ActionResult) => void = () => {}
    handleSwitchAccountLogoutAction.mockImplementation(
      () => new Promise<ActionResult>((resolve) => { finish = resolve }),
    )
    renderActions()
    fireEvent.click(useOtherAccountButton())

    await waitFor(() => expect(useOtherAccountButton().disabled).toBe(true))
    fireEvent.click(useOtherAccountButton())
    expect(handleSwitchAccountLogoutAction).toHaveBeenCalledTimes(1)
    expect(replace).not.toHaveBeenCalled()

    finish({ hasError: false, message: 'ok', payload: null })
    await waitFor(() => expect(replace).toHaveBeenCalledWith(LOGIN_URL))
  })

  it('an error: shows the error toast, does not navigate, and the button is usable again', async () => {
    handleSwitchAccountLogoutAction.mockImplementation(async () => ({ hasError: true, message: 'GENERIC', payload: null }))
    renderActions()
    fireEvent.click(useOtherAccountButton())

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1))
    expect(toastError).toHaveBeenCalledWith('No pudimos cerrar tu sesión. Probá de nuevo.')
    expect(replace).not.toHaveBeenCalled()
    await waitFor(() => expect(useOtherAccountButton().disabled).toBe(false))
  })

  it('after an error the person can try again and it works', async () => {
    handleSwitchAccountLogoutAction.mockImplementationOnce(async () => ({ hasError: true, message: 'GENERIC', payload: null }))
    renderActions()
    fireEvent.click(useOtherAccountButton())
    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(useOtherAccountButton().disabled).toBe(false))

    fireEvent.click(useOtherAccountButton())
    await waitFor(() => expect(replace).toHaveBeenCalledWith(LOGIN_URL))
  })
})
