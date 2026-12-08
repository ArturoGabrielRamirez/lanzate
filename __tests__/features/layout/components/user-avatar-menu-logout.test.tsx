/**
 * UserAvatarMenu, the logout item (stage 5, round 2)
 *
 * The menu uses `useOfflineSafeLogout` (real hook) and `OfflineLogoutDialog` (real component). The server action,
 * the queue count, `clearOfflineData` and `localSignOut` are fakes. Checks what the component wires: the item asks
 * for the logout, with pending work the dialog opens with the count and the action is not called yet, "Cerrar sesión
 * igual" signs out, a server success goes to the home with `router.push`, a local one with a full reload
 * (`window.location.assign`), and an error shows the toast and does not navigate.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl'

type ActionResult = { hasError: boolean; message: string; payload: unknown }

const handleLogoutAction = mock(async (): Promise<ActionResult> => ({ hasError: false, message: 'ok', payload: null }))
const countPending = mock(async (): Promise<number | null> => 0)
const clearOfflineData = mock(async (_options?: { keepQueue?: boolean }) => ({ keepQueue: true, failedSteps: [] }))
const localSignOut = mock(() => {})
const push = mock((_href: string) => {})
const toastError = mock((_message: string) => {})
const assign = mock((_url: string) => {})

mock.module('@/features/auth/actions/handle-logout.action', () => ({ handleLogoutAction }))
mock.module('@/features/offline/utils/count-pending-offline-logout-items', () => ({ countPendingOfflineLogoutItems: countPending }))
mock.module('@/features/offline/services/clear-offline-data', () => ({ clearOfflineData }))
mock.module('@/features/offline/utils/local-sign-out', () => ({ localSignOut }))
mock.module('@/features/onboarding/hooks/use-onboarding-tour', () => ({ useOnboardingTour: () => ({ startTour: () => {} }) }))
mock.module('sonner', () => ({ toast: { error: toastError, success: mock(() => {}) } }))

const { UserAvatarMenu } = await import('@/features/layout/components/user-avatar-menu')

const router = { push, replace: push, prefetch: () => {}, back: () => {}, forward: () => {}, refresh: () => {}, bfcacheId: '' }
const realLocation = Object.getOwnPropertyDescriptor(window, 'location')
const originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine')

function setOnLine(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value })
}

beforeEach(() => {
  handleLogoutAction.mockReset()
  handleLogoutAction.mockImplementation(async () => ({ hasError: false, message: 'ok', payload: null }))
  countPending.mockReset()
  countPending.mockImplementation(async () => 0)
  clearOfflineData.mockClear()
  localSignOut.mockClear()
  push.mockClear()
  toastError.mockClear()
  assign.mockClear()
  setOnLine(true)
  Object.defineProperty(window, 'location', { value: { assign }, writable: true, configurable: true })
})

afterEach(() => {
  cleanup()
  if (realLocation) Object.defineProperty(window, 'location', realLocation)
  if (originalOnLine) Object.defineProperty(window.navigator, 'onLine', originalOnLine)
})

/** Renders the menu and opens it (the logout item lives inside the dropdown). */
async function renderOpenMenu() {
  render(
    <AppRouterContext.Provider value={router}>
      <UserAvatarMenu user={{ name: 'Ana Prueba', email: 'ana@example.com', image: null }} isLanzateAgent={false} />
    </AppRouterContext.Provider>,
  )
  const trigger = document.querySelector('[data-slot="drop-drawer-trigger"]') as HTMLElement
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false })
  fireEvent.click(trigger)

  return await screen.findByText('Cerrar Sesión')
}

describe('UserAvatarMenu logout', () => {
  it('nothing pending, online: the action runs, the device is cleared and the person goes home with the router', async () => {
    fireEvent.click(await renderOpenMenu())

    await waitFor(() => expect(push).toHaveBeenCalledTimes(1))
    expect(handleLogoutAction).toHaveBeenCalledTimes(1)
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: false })
    expect(assign).not.toHaveBeenCalled()
    expect(screen.queryByText('Hay cambios pendientes')).toBeNull()
  })

  it('pending work: the dialog with the count opens first and the action has not been called', async () => {
    countPending.mockImplementation(async () => 3)
    fireEvent.click(await renderOpenMenu())

    expect(await screen.findByText('Hay cambios pendientes')).toBeTruthy()
    expect(screen.getByText(/3 operaciones pendientes/)).toBeTruthy()
    expect(handleLogoutAction).not.toHaveBeenCalled()
    expect(clearOfflineData).not.toHaveBeenCalled()
  })

  it('unreadable queue: the dialog says it could not check', async () => {
    countPending.mockImplementation(async () => null)
    fireEvent.click(await renderOpenMenu())

    expect(await screen.findByText('No pudimos revisar tus cambios pendientes')).toBeTruthy()
    expect(handleLogoutAction).not.toHaveBeenCalled()
  })

  it('"Cerrar sesión igual" signs out keeping the queue and goes home', async () => {
    countPending.mockImplementation(async () => 2)
    fireEvent.click(await renderOpenMenu())
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión igual' }))

    await waitFor(() => expect(push).toHaveBeenCalledTimes(1))
    expect(handleLogoutAction).toHaveBeenCalledTimes(1)
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true })
  })

  it('"Cancelar" closes the dialog and nothing is signed out', async () => {
    countPending.mockImplementation(async () => 2)
    fireEvent.click(await renderOpenMenu())
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))

    await waitFor(() => expect(screen.queryByText('Hay cambios pendientes')).toBeNull())
    expect(handleLogoutAction).not.toHaveBeenCalled()
    expect(clearOfflineData).not.toHaveBeenCalled()
    expect(push).not.toHaveBeenCalled()
  })

  it('offline: local sign-out and a FULL reload, never the router', async () => {
    setOnLine(false)
    fireEvent.click(await renderOpenMenu())

    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1))
    expect(assign.mock.calls[0][0]).toMatch(/^\//)
    expect(localSignOut).toHaveBeenCalledTimes(1)
    expect(handleLogoutAction).not.toHaveBeenCalled()
    expect(push).not.toHaveBeenCalled()
  })

  it('a server error shows the toast and does not navigate or delete', async () => {
    handleLogoutAction.mockImplementation(async () => ({ hasError: true, message: 'x', payload: null }))
    fireEvent.click(await renderOpenMenu())

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1))
    expect(push).not.toHaveBeenCalled()
    expect(assign).not.toHaveBeenCalled()
    expect(clearOfflineData).not.toHaveBeenCalled()
  })
})
