import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl'

const countPending = mock(async (): Promise<number | null> => 0)
const clearOfflineData = mock(async () => ({ keepQueue: true, failedSteps: [] }))
const localSignOut = mock(() => {})

mock.module('@/features/offline/utils/count-pending-offline-logout-items', () => ({
  countPendingOfflineLogoutItems: countPending,
}))
mock.module('@/features/offline/services/clear-offline-data', () => ({
  clearOfflineData,
}))
mock.module('@/features/offline/utils/local-sign-out', () => ({
  localSignOut,
}))
mock.module('@/features/offline/constants/offline.constants', () => ({
  LOGOUT_REQUEST_TIMEOUT_MS: 20,
}))

const { useOfflineSafeLogout } = await import('@/features/offline/hooks/use-offline-safe-logout')

function Harness({
  action,
}: {
  action: () => Promise<{ hasError: boolean; message: string; payload: unknown }>
}) {
  const logout = useOfflineSafeLogout({
    logoutAction: action,
    onServerSuccess: () => {},
    onLocalSuccess: () => {},
  })

  return (
    <div>
      <button type="button" onClick={() => void logout.requestLogout()}>logout</button>
      {logout.open && <span>pending-dialog</span>}
      {logout.pendingCount > 0 && <span>{logout.pendingCount}</span>}
    </div>
  )
}

const originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine')

function setOnLine(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value })
}

beforeEach(() => {
  countPending.mockReset()
  countPending.mockImplementation(async () => 0)
  clearOfflineData.mockClear()
  localSignOut.mockClear()
  setOnLine(true)
})

afterEach(() => {
  cleanup()
  if (originalOnLine) Object.defineProperty(window.navigator, 'onLine', originalOnLine)
})

describe('useOfflineSafeLogout', () => {
  it('does not call the action or clear data when offline', async () => {
    setOnLine(false)
    const action = mock(async () => ({ hasError: false, message: 'ok', payload: null }))
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(localSignOut).toHaveBeenCalledTimes(1))
    expect(action).not.toHaveBeenCalled()
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: false })
  })

  it('does not clear data when the server returns hasError', async () => {
    const action = mock(async () => ({ hasError: true, message: 'server error', payload: null }))
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(action).toHaveBeenCalledTimes(1))
    expect(clearOfflineData).not.toHaveBeenCalled()
    expect(localSignOut).not.toHaveBeenCalled()
  })

  it('uses local logout when the action rejects', async () => {
    const action = mock(async () => {
      throw new Error('network')
    })
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(localSignOut).toHaveBeenCalledTimes(1))
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: false })
  })

  it('uses local logout when the action never responds', async () => {
    const action = mock(() => new Promise<{ hasError: boolean; message: string; payload: unknown }>(() => {}))
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(localSignOut).toHaveBeenCalledTimes(1), { timeout: 500 })
  })

  it('opens the confirmation and keeps the queue when pending work exists', async () => {
    countPending.mockImplementation(async () => 2)
    const action = mock(async () => ({ hasError: false, message: 'ok', payload: null }))
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(screen.getByText('pending-dialog')).toBeTruthy())
    expect(action).not.toHaveBeenCalled()
  })

  it('blocks closing when queue inspection fails', async () => {
    countPending.mockImplementation(async () => null)
    const action = mock(async () => ({ hasError: false, message: 'ok', payload: null }))
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(countPending).toHaveBeenCalledTimes(1))
    expect(action).not.toHaveBeenCalled()
    expect(clearOfflineData).not.toHaveBeenCalled()
    expect(localSignOut).not.toHaveBeenCalled()
  })
})
