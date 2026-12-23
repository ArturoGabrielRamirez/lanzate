/**
 * LogoutButton (stage 5, round 2)
 *
 * Real `useOfflineSafeLogout` and `OfflineLogoutDialog`; the server action, the queue count, `clearOfflineData` and
 * `localSignOut` are fakes. Checks that the button opens the pending-work dialog before calling the action, that a
 * confirmed or direct sign-out ends with a full reload (`window.location.assign`), that the button is disabled while
 * it runs and that a server error shows its message and does not navigate.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl'

type ActionResult = { hasError: boolean; message: string; payload: unknown }

const handleLogoutAction = mock(async (): Promise<ActionResult> => ({ hasError: false, message: 'ok', payload: null }))
const countPending = mock(async (): Promise<number | null> => 0)
const clearOfflineData = mock(async (_options?: { keepQueue?: boolean }) => ({ keepQueue: true, failedSteps: [] }))
const localSignOut = mock(() => {})
const assign = mock((_url: string) => {})

mock.module('@/features/auth/actions/handle-logout.action', () => ({ handleLogoutAction }))
mock.module('@/features/offline/utils/count-pending-offline-logout-items', () => ({ countPendingOfflineLogoutItems: countPending }))
mock.module('@/features/offline/services/clear-offline-data', () => ({ clearOfflineData }))
mock.module('@/features/offline/utils/local-sign-out', () => ({ localSignOut }))

const { LogoutButton } = await import('@/features/dashboard/components/logout-button')

const realLocation = Object.getOwnPropertyDescriptor(window, 'location')
const originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine')

function setOnLine(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value })
}

const logoutButton = () => screen.getByRole('button', { name: 'Cerrar Sesión' }) as HTMLButtonElement

beforeEach(() => {
  handleLogoutAction.mockReset()
  handleLogoutAction.mockImplementation(async () => ({ hasError: false, message: 'ok', payload: null }))
  countPending.mockReset()
  countPending.mockImplementation(async () => 0)
  clearOfflineData.mockClear()
  localSignOut.mockClear()
  assign.mockClear()
  setOnLine(true)
  Object.defineProperty(window, 'location', { value: { assign }, writable: true, configurable: true })
})

afterEach(() => {
  cleanup()
  if (realLocation) Object.defineProperty(window, 'location', realLocation)
  if (originalOnLine) Object.defineProperty(window.navigator, 'onLine', originalOnLine)
})

describe('LogoutButton', () => {
  it('renders idle and does nothing until it is clicked', () => {
    render(<LogoutButton />)

    expect(logoutButton().disabled).toBe(false)
    expect(handleLogoutAction).not.toHaveBeenCalled()
    expect(countPending).not.toHaveBeenCalled()
  })

  it('nothing pending: calls the action, clears everything and reloads to the home', async () => {
    render(<LogoutButton />)
    fireEvent.click(logoutButton())

    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1))
    expect(handleLogoutAction).toHaveBeenCalledTimes(1)
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: false })
    expect(assign.mock.calls[0][0]).toMatch(/^\//)
  })

  it('pending work: opens the dialog with the count and has not called the action yet', async () => {
    countPending.mockImplementation(async () => 1)
    render(<LogoutButton />)
    fireEvent.click(logoutButton())

    expect(await screen.findByText('Hay cambios pendientes')).toBeTruthy()
    expect(screen.getByText(/1 operación pendiente/)).toBeTruthy()
    expect(handleLogoutAction).not.toHaveBeenCalled()
    expect(assign).not.toHaveBeenCalled()
  })

  it('confirming the dialog signs out keeping the queue', async () => {
    countPending.mockImplementation(async () => 5)
    render(<LogoutButton />)
    fireEvent.click(logoutButton())
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión igual' }))

    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1))
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true })
  })

  it('cancelling the dialog does not sign out', async () => {
    countPending.mockImplementation(async () => 5)
    render(<LogoutButton />)
    fireEvent.click(logoutButton())
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))

    await waitFor(() => expect(screen.queryByText('Hay cambios pendientes')).toBeNull())
    expect(handleLogoutAction).not.toHaveBeenCalled()
    expect(clearOfflineData).not.toHaveBeenCalled()
    expect(assign).not.toHaveBeenCalled()
  })

  it('is disabled while the action runs', async () => {
    let finish: (value: ActionResult) => void = () => {}
    handleLogoutAction.mockImplementation(() => new Promise<ActionResult>((resolve) => { finish = resolve }))
    render(<LogoutButton />)
    fireEvent.click(logoutButton())

    await waitFor(() => expect(logoutButton().disabled).toBe(true))
    finish({ hasError: false, message: 'ok', payload: null })
    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1))
  })

  it('offline: local sign-out and reload, the action is never called', async () => {
    setOnLine(false)
    render(<LogoutButton />)
    fireEvent.click(logoutButton())

    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1))
    expect(localSignOut).toHaveBeenCalledTimes(1)
    expect(handleLogoutAction).not.toHaveBeenCalled()
  })

  it('a server error shows its message, does not reload and does not delete', async () => {
    handleLogoutAction.mockImplementation(async () => ({ hasError: true, message: 'No se pudo hoy', payload: null }))
    render(<LogoutButton />)
    fireEvent.click(logoutButton())

    expect(await screen.findByText('No se pudo hoy')).toBeTruthy()
    expect(assign).not.toHaveBeenCalled()
    expect(clearOfflineData).not.toHaveBeenCalled()
    await waitFor(() => expect(logoutButton().disabled).toBe(false))
  })
})
