/**
 * useOfflineSafeLogout, matrix of the final behaviour (stage 5, round 2)
 *
 * Complements `use-offline-safe-logout.test.tsx` with the cells it does not cover: online/offline x 0/N/null with
 * what is called and with which `keepQueue`, the success callbacks (server vs local), `hasError` from the dialog,
 * the 5 s limit followed by a late answer, a double confirm, cancel before confirming, a local sign-out that fails
 * from the dialog and the recount that protects the queue on every path. The queue count, `clearOfflineData` and
 * `localSignOut` are fakes; the planner and the hook are the real code.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl'

type ActionResult = { hasError: boolean; message: string; payload: unknown }

const countPending = mock(async (): Promise<number | null> => 0)
const clearOfflineData = mock(async (_options?: { keepQueue?: boolean }) => ({ keepQueue: true, failedSteps: [] }))
const localSignOut = mock(() => {})
const onError = mock((_message: string) => {})
const onLocalSuccess = mock(() => {})
const onServerSuccess = mock(() => {})

mock.module('@/features/offline/utils/count-pending-offline-logout-items', () => ({
  countPendingOfflineLogoutItems: countPending,
}))
mock.module('@/features/offline/services/clear-offline-data', () => ({ clearOfflineData }))
mock.module('@/features/offline/utils/local-sign-out', () => ({ localSignOut }))
mock.module('@/features/offline/constants/offline.constants', () => ({ LOGOUT_REQUEST_TIMEOUT_MS: 20 }))

const { useOfflineSafeLogout } = await import('@/features/offline/hooks/use-offline-safe-logout')

function Harness({ action }: { action: () => Promise<ActionResult> }) {
  const logout = useOfflineSafeLogout({ logoutAction: action, onServerSuccess, onLocalSuccess, onError })

  return (
    <div>
      <button type="button" onClick={() => void logout.requestLogout()}>logout</button>
      {logout.open && <button type="button" onClick={logout.confirmLogout}>confirm</button>}
      <button type="button" onClick={logout.cancelLogout}>cancel</button>
      <span>{logout.isPending ? 'busy' : 'idle'}</span>
      <span>{logout.open ? 'dialog-open' : 'dialog-closed'}</span>
      <span>{`count:${logout.pendingCount === null ? 'null' : logout.pendingCount}`}</span>
    </div>
  )
}

const ok = async (): Promise<ActionResult> => ({ hasError: false, message: 'ok', payload: null })
const originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine')

function setOnLine(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, value })
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

beforeEach(() => {
  countPending.mockReset()
  countPending.mockImplementation(async () => 0)
  clearOfflineData.mockClear()
  localSignOut.mockReset()
  localSignOut.mockImplementation(() => {})
  onError.mockClear()
  onLocalSuccess.mockClear()
  onServerSuccess.mockClear()
  setOnLine(true)
})

afterEach(() => {
  cleanup()
  if (originalOnLine) Object.defineProperty(window.navigator, 'onLine', originalOnLine)
})

describe('online, nothing pending (count 0): direct, no dialog', () => {
  it('calls the action, then clears everything (keepQueue false) and reports a server success', async () => {
    const action = mock(ok)
    render(<Harness action={action} />)
    click('logout')

    await waitFor(() => expect(onServerSuccess).toHaveBeenCalledTimes(1))
    expect(action).toHaveBeenCalledTimes(1)
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: false })
    expect(localSignOut).not.toHaveBeenCalled()
    expect(onLocalSuccess).not.toHaveBeenCalled()
    expect(screen.getByText('dialog-closed')).toBeTruthy()
    await waitFor(() => expect(screen.getByText('idle')).toBeTruthy())
  })
})

describe('online, N pending: the dialog first, the queue is kept', () => {
  beforeEach(() => {
    countPending.mockImplementation(async () => 4)
  })

  it('opens the dialog with the count and touches nothing until it is confirmed', async () => {
    const action = mock(ok)
    render(<Harness action={action} />)
    click('logout')

    await waitFor(() => expect(screen.getByText('dialog-open')).toBeTruthy())
    expect(screen.getByText('count:4')).toBeTruthy()
    expect(action).not.toHaveBeenCalled()
    expect(clearOfflineData).not.toHaveBeenCalled()
    expect(localSignOut).not.toHaveBeenCalled()
  })

  it('confirm: the action runs, keepQueue is true WITHOUT a second count, the dialog closes, server success', async () => {
    const action = mock(ok)
    render(<Harness action={action} />)
    click('logout')
    await waitFor(() => expect(screen.getByText('dialog-open')).toBeTruthy())

    click('confirm')

    await waitFor(() => expect(onServerSuccess).toHaveBeenCalledTimes(1))
    expect(action).toHaveBeenCalledTimes(1)
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true })
    // Only the count that planned the dialog: with keepQueue true there is nothing left to protect.
    expect(countPending).toHaveBeenCalledTimes(1)
    expect(screen.getByText('dialog-closed')).toBeTruthy()
  })

  it('cancel before confirming: the dialog closes and nothing runs', async () => {
    const action = mock(ok)
    render(<Harness action={action} />)
    click('logout')
    await waitFor(() => expect(screen.getByText('dialog-open')).toBeTruthy())

    click('cancel')

    expect(screen.getByText('dialog-closed')).toBeTruthy()
    expect(action).not.toHaveBeenCalled()
    expect(clearOfflineData).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByText('idle')).toBeTruthy())
  })

  it('the server answers hasError after the confirmation: toast with its message, dialog closes, nothing deleted', async () => {
    const action = mock(async () => ({ hasError: true, message: 'boom from server', payload: null }))
    render(<Harness action={action} />)
    click('logout')
    await waitFor(() => expect(screen.getByText('dialog-open')).toBeTruthy())

    click('confirm')

    await waitFor(() => expect(onError).toHaveBeenCalledWith('boom from server'))
    await waitFor(() => expect(screen.getByText('dialog-closed')).toBeTruthy())
    expect(clearOfflineData).not.toHaveBeenCalled()
    expect(localSignOut).not.toHaveBeenCalled()
    expect(onServerSuccess).not.toHaveBeenCalled()
  })

  it('hasError with an empty message falls back to the generic text', async () => {
    const action = mock(async () => ({ hasError: true, message: '', payload: null }))
    render(<Harness action={action} />)
    click('logout')
    await waitFor(() => expect(screen.getByText('dialog-open')).toBeTruthy())
    click('confirm')

    await waitFor(() => expect(onError).toHaveBeenCalledWith('No se pudo cerrar la sesión.'))
  })

  it('a double click on confirm runs the action once', async () => {
    let finish: (value: ActionResult) => void = () => {}
    const action = mock(() => new Promise<ActionResult>((resolve) => { finish = resolve }))
    render(<Harness action={action} />)
    click('logout')
    await waitFor(() => expect(screen.getByText('dialog-open')).toBeTruthy())

    const confirm = screen.getByRole('button', { name: 'confirm' })
    fireEvent.click(confirm)
    fireEvent.click(confirm)
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1))

    finish({ hasError: false, message: 'ok', payload: null })
    await waitFor(() => expect(clearOfflineData).toHaveBeenCalledTimes(1))
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('the action never answers after the confirmation: local sign-out after the limit, keepQueue true, local success', async () => {
    const action = mock(() => new Promise<ActionResult>(() => {}))
    render(<Harness action={action} />)
    click('logout')
    await waitFor(() => expect(screen.getByText('dialog-open')).toBeTruthy())

    click('confirm')

    await waitFor(() => expect(localSignOut).toHaveBeenCalledTimes(1), { timeout: 500 })
    await waitFor(() => expect(onLocalSuccess).toHaveBeenCalledTimes(1))
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true })
    expect(onServerSuccess).not.toHaveBeenCalled()
  })

  it('a local sign-out that throws from the dialog: error reported, the dialog closes, nothing is cleared', async () => {
    setOnLine(false)
    localSignOut.mockImplementation(() => {
      throw new Error('storage blocked')
    })
    const action = mock(ok)
    render(<Harness action={action} />)
    click('logout')
    await waitFor(() => expect(screen.getByText('dialog-open')).toBeTruthy())

    click('confirm')

    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByText('dialog-closed')).toBeTruthy())
    expect(clearOfflineData).not.toHaveBeenCalled()
    expect(onLocalSuccess).not.toHaveBeenCalled()
    expect(action).not.toHaveBeenCalled()
  })
})

describe('offline, nothing pending (count 0): local sign-out without dialog', () => {
  it('signs out locally, never calls the action, clears everything and reports a local success', async () => {
    setOnLine(false)
    const action = mock(ok)
    render(<Harness action={action} />)
    click('logout')

    await waitFor(() => expect(onLocalSuccess).toHaveBeenCalledTimes(1))
    expect(action).not.toHaveBeenCalled()
    expect(localSignOut).toHaveBeenCalledTimes(1)
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: false })
    expect(onServerSuccess).not.toHaveBeenCalled()
    expect(screen.getByText('dialog-closed')).toBeTruthy()
  })

  it('the tokens are removed BEFORE the data is cleared (order)', async () => {
    setOnLine(false)
    const order: string[] = []
    localSignOut.mockImplementation(() => {
      order.push('localSignOut')
    })
    clearOfflineData.mockImplementation(async () => {
      order.push('clear')

      return { keepQueue: false, failedSteps: [] }
    })
    render(<Harness action={mock(ok)} />)
    click('logout')

    await waitFor(() => expect(onLocalSuccess).toHaveBeenCalled())
    expect(order).toEqual(['localSignOut', 'clear'])
  })
})

describe('offline, N pending: the dialog with the count before leaving', () => {
  it('confirm: local sign-out, keepQueue true, local success, the action is never called', async () => {
    setOnLine(false)
    countPending.mockImplementation(async () => 2)
    const action = mock(ok)
    render(<Harness action={action} />)
    click('logout')
    await waitFor(() => expect(screen.getByText('dialog-open')).toBeTruthy())
    expect(screen.getByText('count:2')).toBeTruthy()
    expect(localSignOut).not.toHaveBeenCalled()

    click('confirm')

    await waitFor(() => expect(onLocalSuccess).toHaveBeenCalledTimes(1))
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true })
    expect(action).not.toHaveBeenCalled()
  })

  it('cancel: nothing is signed out', async () => {
    setOnLine(false)
    countPending.mockImplementation(async () => 2)
    render(<Harness action={mock(ok)} />)
    click('logout')
    await waitFor(() => expect(screen.getByText('dialog-open')).toBeTruthy())

    click('cancel')

    expect(localSignOut).not.toHaveBeenCalled()
    expect(clearOfflineData).not.toHaveBeenCalled()
  })
})

describe('unknown count (null)', () => {
  it('is exposed as null (the dialog then says it could not check) and is handled as pending', async () => {
    countPending.mockImplementation(async () => null)
    render(<Harness action={mock(ok)} />)
    click('logout')

    await waitFor(() => expect(screen.getByText('dialog-open')).toBeTruthy())
    expect(screen.getByText('count:null')).toBeTruthy()
  })
})

describe('recount before deleting the queue', () => {
  it('online, count 0 then 0 again: keepQueue false (the only way to delete the queue)', async () => {
    render(<Harness action={mock(ok)} />)
    click('logout')

    await waitFor(() => expect(clearOfflineData).toHaveBeenCalledTimes(1))
    expect(countPending).toHaveBeenCalledTimes(2)
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: false })
  })

  it('the recount happens AFTER the action answered (not before it)', async () => {
    const order: string[] = []
    countPending.mockImplementation(async () => {
      order.push('count')

      return 0
    })
    const action = mock(async () => {
      order.push('action')

      return { hasError: false, message: 'ok', payload: null }
    })
    render(<Harness action={action} />)
    click('logout')

    await waitFor(() => expect(clearOfflineData).toHaveBeenCalledTimes(1))
    expect(order).toEqual(['count', 'action', 'count'])
  })

  it('the action times out and the queue grew meanwhile: the local path keeps the queue', async () => {
    countPending.mockImplementationOnce(async () => 0)
    countPending.mockImplementation(async () => 1)
    render(<Harness action={() => new Promise<ActionResult>(() => {})} />)
    click('logout')

    await waitFor(() => expect(clearOfflineData).toHaveBeenCalledTimes(1), { timeout: 500 })
    expect(clearOfflineData).toHaveBeenCalledWith({ keepQueue: true })
    expect(localSignOut).toHaveBeenCalledTimes(1)
  })

  it('a late answer after the limit does not run the cleanup a second time', async () => {
    let respond: (value: ActionResult) => void = () => {}
    const action = mock(() => new Promise<ActionResult>((resolve) => { respond = resolve }))
    render(<Harness action={action} />)
    click('logout')

    await waitFor(() => expect(onLocalSuccess).toHaveBeenCalledTimes(1), { timeout: 500 })
    respond({ hasError: false, message: 'ok', payload: null })
    await new Promise((resolve) => setTimeout(resolve, 40))

    expect(clearOfflineData).toHaveBeenCalledTimes(1)
    expect(localSignOut).toHaveBeenCalledTimes(1)
    expect(onServerSuccess).not.toHaveBeenCalled()
  })
})
