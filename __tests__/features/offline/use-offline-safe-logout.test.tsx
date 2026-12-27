import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl'

const countPending = mock(async (): Promise<number | null> => 0)
const clearOfflineData = mock(async () => ({ keepQueue: true, failedSteps: [] }))
const localSignOut = mock(() => {})
const onError = mock((_message: string) => {})
const onLocalSuccess = mock(() => {})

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
    onLocalSuccess,
    onError,
  })

  return (
    <div>
      <button type="button" onClick={() => void logout.requestLogout()}>logout</button>
      {logout.open && <button type="button" onClick={logout.confirmLogout}>confirm</button>}
      <button type="button" onClick={logout.cancelLogout}>cancel</button>
      <span>{logout.isPending ? 'busy' : 'idle'}</span>
      {logout.open && <span>pending-dialog</span>}
      {(logout.pendingCount ?? 0) > 0 && <span>{logout.pendingCount}</span>}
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
  localSignOut.mockReset()
  localSignOut.mockImplementation(() => {})
  onError.mockClear()
  onLocalSuccess.mockClear()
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

  it('online with an unreadable queue: asks first, then signs out keeping the queue', async () => {
    countPending.mockImplementation(async () => null)
    const action = mock(async () => ({ hasError: false, message: 'ok', payload: null }))
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(screen.getByText('pending-dialog')).toBeTruthy())
    expect(action).not.toHaveBeenCalled()
    expect(clearOfflineData).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'confirm' }))
    await waitFor(() => expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true }))
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('offline with an unreadable queue: asks first, then signs out locally keeping the queue', async () => {
    setOnLine(false)
    countPending.mockImplementation(async () => null)
    const action = mock(async () => ({ hasError: false, message: 'ok', payload: null }))
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(screen.getByText('pending-dialog')).toBeTruthy())
    expect(localSignOut).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'confirm' }))
    await waitFor(() => expect(localSignOut).toHaveBeenCalledTimes(1))
    expect(action).not.toHaveBeenCalled()
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true })
  })

  it('offline with pending work: shows the dialog with the count before signing out', async () => {
    setOnLine(false)
    countPending.mockImplementation(async () => 3)
    const action = mock(async () => ({ hasError: false, message: 'ok', payload: null }))
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(screen.getByText('pending-dialog')).toBeTruthy())
    expect(screen.getByText('3')).toBeTruthy()
    expect(localSignOut).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'confirm' }))
    await waitFor(() => expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true }))
  })

  it('keeps the queue when it grows from 0 to 1 while the server action is running', async () => {
    countPending.mockImplementationOnce(async () => 0)
    countPending.mockImplementation(async () => 1)
    const action = mock(async () => ({ hasError: false, message: 'ok', payload: null }))
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(clearOfflineData).toHaveBeenCalledTimes(1))
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true })
  })

  it('keeps the queue when the recount right before deleting is unreadable', async () => {
    countPending.mockImplementationOnce(async () => 0)
    countPending.mockImplementation(async () => null)
    const action = mock(async () => ({ hasError: false, message: 'ok', payload: null }))
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(clearOfflineData).toHaveBeenCalledTimes(1))
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true })
  })

  it('keeps the queue in the local path too when the recount is not zero', async () => {
    setOnLine(false)
    countPending.mockImplementationOnce(async () => 0)
    countPending.mockImplementation(async () => 2)
    const action = mock(async () => ({ hasError: false, message: 'ok', payload: null }))
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(clearOfflineData).toHaveBeenCalledTimes(1))
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true })
  })

  it('warns instead of swallowing a failure after the server closed the session', async () => {
    clearOfflineData.mockImplementationOnce(async () => {
      throw new Error('idb broke')
    })
    const warn = mock(() => {})
    const originalWarn = console.warn
    console.warn = warn
    try {
      const action = mock(async () => ({ hasError: false, message: 'ok', payload: null }))
      render(<Harness action={action} />)
      fireEvent.click(screen.getByRole('button', { name: 'logout' }))

      await waitFor(() => expect(warn).toHaveBeenCalledTimes(1))
      expect(localSignOut).not.toHaveBeenCalled()
    } finally {
      console.warn = originalWarn
    }
  })

  it('a second click while the queue is being counted does not start a second sign-out', async () => {
    let release: (value: number) => void = () => {}
    countPending.mockImplementationOnce(() => new Promise<number>((resolve) => { release = resolve }))
    const action = mock(async () => ({ hasError: false, message: 'ok', payload: null }))
    render(<Harness action={action} />)
    const button = screen.getByRole('button', { name: 'logout' })
    fireEvent.click(button)
    fireEvent.click(button)
    release(0)

    await waitFor(() => expect(clearOfflineData).toHaveBeenCalledTimes(1))
    expect(action).toHaveBeenCalledTimes(1)
    // One count to plan, one recount right before deleting; the second click added none.
    expect(countPending).toHaveBeenCalledTimes(2)
  })

  it('reports the error, clears nothing and stops spinning when the local sign-out throws', async () => {
    setOnLine(false)
    localSignOut.mockImplementation(() => {
      throw new Error('storage blocked')
    })
    const action = mock(async () => ({ hasError: false, message: 'ok', payload: null }))
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    expect(clearOfflineData).not.toHaveBeenCalled()
    expect(onLocalSuccess).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByText('idle')).toBeTruthy())
  })

  it('ignores cancel while the sign-out is running', async () => {
    countPending.mockImplementationOnce(async () => 2)
    let finish: () => void = () => {}
    const action = mock(
      () => new Promise<{ hasError: boolean; message: string; payload: unknown }>((resolve) => {
        finish = () => resolve({ hasError: false, message: 'ok', payload: null })
      })
    )
    render(<Harness action={action} />)
    fireEvent.click(screen.getByRole('button', { name: 'logout' }))
    await waitFor(() => expect(screen.getByText('pending-dialog')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: 'confirm' }))
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'cancel' }))

    expect(screen.getByText('pending-dialog')).toBeTruthy()
    finish()
  })
})
