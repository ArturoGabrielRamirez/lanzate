/**
 * StoreContinueActions with the offline-safe logout (stage 5, round 2)
 *
 * `store-continue-actions.test.tsx` covers the screen with nothing in the queue. This file covers what the stage
 * added: with pending work the dialog opens first (and the switch-account action is not called), confirming keeps the
 * queue and navigates to the login address, cancelling does nothing, and offline the sign-out is local and still ends
 * on the login address. The queue count, `clearOfflineData` and `localSignOut` are fakes.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl'

type ActionResult = { hasError: boolean; message: string; payload: null }

const LOGIN_URL = 'http://localhost:3000/es/login?redirect=http%3A%2F%2Flocalhost%3A3000%2Fissue'

const handleSwitchAccountLogoutAction = mock(async (): Promise<ActionResult> => ({ hasError: false, message: 'ok', payload: null }))
const countPending = mock(async (): Promise<number | null> => 0)
const clearOfflineData = mock(async (_options?: { keepQueue?: boolean }) => ({ keepQueue: true, failedSteps: [] }))
const localSignOut = mock(() => {})

mock.module('@/features/auth/actions', () =>
  mockBarrelExports('features/auth/actions/index.ts', { handleSwitchAccountLogoutAction }),
)
mock.module('@/features/offline/utils/count-pending-offline-logout-items', () => ({ countPendingOfflineLogoutItems: countPending }))
mock.module('@/features/offline/services/clear-offline-data', () => ({ clearOfflineData }))
mock.module('@/features/offline/utils/local-sign-out', () => ({ localSignOut }))
mock.module('sonner', () => ({ toast: { error: mock(() => {}), success: mock(() => {}) } }))

const { StoreContinueActions } = await import('@/features/auth/components/store-continue-actions')

const replace = mock((_url: string) => {})
const realLocation = Object.getOwnPropertyDescriptor(window, 'location')
const originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine')

function setOnLine(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value })
}

beforeEach(() => {
  handleSwitchAccountLogoutAction.mockReset()
  handleSwitchAccountLogoutAction.mockImplementation(async () => ({ hasError: false, message: 'ok', payload: null }))
  countPending.mockReset()
  countPending.mockImplementation(async () => 0)
  clearOfflineData.mockClear()
  localSignOut.mockClear()
  replace.mockClear()
  setOnLine(true)
  Object.defineProperty(window, 'location', { value: { replace }, writable: true, configurable: true })
})

afterEach(() => {
  cleanup()
  if (realLocation) Object.defineProperty(window, 'location', realLocation)
  if (originalOnLine) Object.defineProperty(window.navigator, 'onLine', originalOnLine)
})

const useOtherAccount = () => screen.getByRole('button', { name: 'Usar otra cuenta' })

describe('StoreContinueActions offline-safe logout', () => {
  it('nothing pending: the action runs and the whole device is cleared', async () => {
    render(<StoreContinueActions loginUrl={LOGIN_URL} storeName="Tienda" />)
    fireEvent.click(useOtherAccount())

    await waitFor(() => expect(replace).toHaveBeenCalledWith(LOGIN_URL))
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: false })
  })

  it('pending work: the dialog opens first and neither the action nor the navigation happen yet', async () => {
    countPending.mockImplementation(async () => 2)
    render(<StoreContinueActions loginUrl={LOGIN_URL} storeName="Tienda" />)
    fireEvent.click(useOtherAccount())

    expect(await screen.findByText('Hay cambios pendientes')).toBeTruthy()
    expect(screen.getByText(/2 operaciones pendientes/)).toBeTruthy()
    expect(handleSwitchAccountLogoutAction).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('confirming keeps the queue and goes to the login address', async () => {
    countPending.mockImplementation(async () => 2)
    render(<StoreContinueActions loginUrl={LOGIN_URL} storeName="Tienda" />)
    fireEvent.click(useOtherAccount())
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión igual' }))

    await waitFor(() => expect(replace).toHaveBeenCalledWith(LOGIN_URL))
    expect(handleSwitchAccountLogoutAction).toHaveBeenCalledTimes(1)
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true })
  })

  it('cancelling does not sign out or navigate', async () => {
    countPending.mockImplementation(async () => 2)
    render(<StoreContinueActions loginUrl={LOGIN_URL} storeName="Tienda" />)
    fireEvent.click(useOtherAccount())
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))

    await waitFor(() => expect(screen.queryByText('Hay cambios pendientes')).toBeNull())
    expect(handleSwitchAccountLogoutAction).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('offline: local sign-out (no action) and still ends on the login address', async () => {
    setOnLine(false)
    render(<StoreContinueActions loginUrl={LOGIN_URL} storeName="Tienda" />)
    fireEvent.click(useOtherAccount())

    await waitFor(() => expect(replace).toHaveBeenCalledWith(LOGIN_URL))
    expect(localSignOut).toHaveBeenCalledTimes(1)
    expect(handleSwitchAccountLogoutAction).not.toHaveBeenCalled()
  })
})
