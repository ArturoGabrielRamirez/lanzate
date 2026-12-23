/**
 * DangerZoneContainer, what happens when the account turns out anonymized (stage 5, round 2)
 *
 * The page loads the deletion status; when it says `isAnonymized` the container finalizes the deletion, signs out of
 * Supabase, wipes this device (`clearDeviceAfterAccountDeletion`: queue included) and only then redirects to the
 * login page, after the 3 s delay. The actions, the Supabase client and the wipe are fakes; the router is a spy
 * provided through the app-router context. The delay timer is captured and fired by hand.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import { cleanup, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl'

const order: string[] = []
const push = mock((href: string) => {
  order.push(`push:${href}`)
})
const signOut = mock(async () => {
  order.push('signOut')
})
const clearDeviceAfterAccountDeletion = mock(async () => {
  order.push('clearDevice')
})
const finalizeAccountDeletionAction = mock(async () => {
  order.push('finalize')

  return { hasError: false, message: 'ok', payload: null }
})
const getDeletionStatusAction = mock(async (): Promise<{ hasError: boolean; message: string; payload: unknown }> => ({
  hasError: false,
  message: 'ok',
  payload: { isDeletionRequested: false, deletionScheduledAt: null, isAnonymized: false },
}))
const getCurrentUserAction = mock(async () => ({ hasError: true, message: 'x', payload: null }))

mock.module('@/features/auth/actions', () => mockBarrelExports('features/auth/actions/index.ts', { getCurrentUserAction }))
mock.module('@/features/profile/actions/finalize-account-deletion.action', () => ({ finalizeAccountDeletionAction }))
mock.module('@/features/profile/actions/get-deletion-status.action', () => ({ getDeletionStatusAction }))
mock.module('@/features/offline/services/clear-device-after-account-deletion', () => ({ clearDeviceAfterAccountDeletion }))
mock.module('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { signOut } }) }))

const { DangerZoneContainer } = await import('@/features/profile/components/danger-zone-container')

const router = { push, replace: push, prefetch: () => {}, back: () => {}, forward: () => {}, refresh: () => {}, bfcacheId: '' }
const realSetTimeout = globalThis.setTimeout
const redirectTimers: Array<() => void> = []

function renderContainer() {
  return render(
    <AppRouterContext.Provider value={router}>
      <DangerZoneContainer />
    </AppRouterContext.Provider>,
  )
}

beforeEach(() => {
  order.length = 0
  redirectTimers.length = 0
  push.mockClear()
  signOut.mockClear()
  clearDeviceAfterAccountDeletion.mockClear()
  finalizeAccountDeletionAction.mockClear()
  getDeletionStatusAction.mockClear()
  getDeletionStatusAction.mockImplementation(async () => ({
    hasError: false,
    message: 'ok',
    payload: { isDeletionRequested: false, deletionScheduledAt: null, isAnonymized: false },
  }))

  // The 3 s redirect delay is captured instead of waited for; everything else keeps the real timer.
  globalThis.setTimeout = ((handler: () => void, delay?: number, ...rest: unknown[]) => {
    if (delay === 3_000) {
      redirectTimers.push(handler)

      return 0 as unknown as ReturnType<typeof setTimeout>
    }

    return realSetTimeout(handler, delay, ...rest)
  }) as typeof setTimeout
})

afterEach(() => {
  cleanup()
  globalThis.setTimeout = realSetTimeout
})

describe('DangerZoneContainer', () => {
  it('a normal account (not anonymized): shows the danger card and wipes nothing', async () => {
    renderContainer()

    await waitFor(() => expect(screen.getByRole('button', { name: 'Eliminar cuenta' })).toBeTruthy())
    expect(signOut).not.toHaveBeenCalled()
    expect(clearDeviceAfterAccountDeletion).not.toHaveBeenCalled()
    expect(redirectTimers).toHaveLength(0)
  })

  it('anonymized: finalize, then signOut, then the device wipe, and only then the delayed redirect', async () => {
    getDeletionStatusAction.mockImplementation(async () => ({
      hasError: false,
      message: 'ok',
      payload: { isDeletionRequested: true, deletionScheduledAt: null, isAnonymized: true },
    }))
    renderContainer()

    await waitFor(() => expect(clearDeviceAfterAccountDeletion).toHaveBeenCalledTimes(1))
    expect(order).toEqual(['finalize', 'signOut', 'clearDevice'])
    // The redirect waits for its 3 s timer: nothing navigated yet.
    expect(push).not.toHaveBeenCalled()
    expect(redirectTimers).toHaveLength(1)

    redirectTimers[0]()

    expect(push).toHaveBeenCalledTimes(1)
    expect(String(push.mock.calls[0][0])).toContain('/login?message=account_deleted')
    expect(order[order.length - 1]).toMatch(/^push:/)
  })

  it('a status error does not wipe anything', async () => {
    getDeletionStatusAction.mockImplementation(async () => ({ hasError: true, message: 'boom', payload: null }))
    renderContainer()

    await waitFor(() => expect(getDeletionStatusAction).toHaveBeenCalled())
    await new Promise((resolve) => realSetTimeout(resolve, 20))

    expect(signOut).not.toHaveBeenCalled()
    expect(clearDeviceAfterAccountDeletion).not.toHaveBeenCalled()
  })
})
