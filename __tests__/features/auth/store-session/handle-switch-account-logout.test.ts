/**
 * Switch Account Logout Action Tests
 *
 * "Use another account" on the "Continue as..." screen: closes the session of the
 * root in THIS browser only (`signOut({ scope: 'local' })`), logs USER_LOGOUT,
 * answers with the generic error when Supabase fails. It does not touch the
 * panel's global logout (`signOut()` with no options). No database, no network.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'

const signOut = mock(async (_options?: unknown): Promise<{ error: unknown }> => ({ error: null }))
const createClient = mock(async () => ({ auth: { signOut } }))
const getAuthUser = mock(async (): Promise<{ id: string } | null> => ({ id: 'supabase-1' }))
const getUserBySupabaseId = mock(async (_id: string): Promise<{ id: string } | null> => ({ id: 'db-user-1' }))
const fireLog = mock((_entry: unknown) => {})
const revalidatePath = mock((_path: string) => {})

mock.module('@/lib/supabase/server', () => ({ createClient }))
mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', { getAuthUser }))
mock.module('@/features/auth/data', () => mockBarrelExports('features/auth/data/index.ts', { getUserBySupabaseId }))
mock.module('@/features/global/utils/fire-log', () => ({ fireLog }))
mock.module('next/cache', () => ({ revalidatePath }))

const { handleSwitchAccountLogoutAction } = await import('@/features/auth/actions/handle-switch-account-logout.action')
const { handleLogoutAction } = await import('@/features/auth/actions/handle-logout.action')
const { AUTH_ERROR_MESSAGES, AUTH_SUCCESS_MESSAGES } = await import('@/features/auth/constants')
const { ACTIVITY_ACTIONS, ENTITY_TYPES } = await import('@/features/global/constants/activity-log.constants')

const realConsoleError = console.error

beforeEach(() => {
  console.error = mock(() => {}) as unknown as typeof console.error
  signOut.mockReset()
  signOut.mockImplementation(async () => ({ error: null }))
  createClient.mockClear()
  getAuthUser.mockReset()
  getAuthUser.mockImplementation(async () => ({ id: 'supabase-1' }))
  getUserBySupabaseId.mockReset()
  getUserBySupabaseId.mockImplementation(async () => ({ id: 'db-user-1' }))
  fireLog.mockClear()
  revalidatePath.mockClear()
})

afterEach(() => {
  console.error = realConsoleError
})

describe('handleSwitchAccountLogoutAction', () => {
  it('calls signOut once, with exactly { scope: "local" } and nothing else', async () => {
    await handleSwitchAccountLogoutAction()
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(signOut.mock.calls[0]).toEqual([{ scope: 'local' }])
  })

  it('takes no parameters and ignores whatever the browser passes: the scope stays local', async () => {
    expect(handleSwitchAccountLogoutAction.length).toBe(0)
    await (handleSwitchAccountLogoutAction as unknown as (arg: unknown) => Promise<unknown>)({ scope: 'global' })
    expect(signOut.mock.calls[0]).toEqual([{ scope: 'local' }])
  })

  it('answers with the logout success message', async () => {
    const result = await handleSwitchAccountLogoutAction()
    expect(result.hasError).toBe(false)
    expect(result.message).toBe(AUTH_SUCCESS_MESSAGES.LOGOUT)
  })

  it('does not revalidate any path (the screen leaves with a full navigation)', async () => {
    await handleSwitchAccountLogoutAction()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('reads the identity before signing out and logs USER_LOGOUT for that user', async () => {
    const order: string[] = []
    getAuthUser.mockImplementation(async () => {
      order.push('getAuthUser')
      return { id: 'supabase-1' }
    })
    signOut.mockImplementation(async () => {
      order.push('signOut')
      return { error: null }
    })

    await handleSwitchAccountLogoutAction()

    expect(order).toEqual(['getAuthUser', 'signOut'])
    expect(getUserBySupabaseId).toHaveBeenCalledWith('supabase-1')
    expect(fireLog).toHaveBeenCalledTimes(1)
    expect(fireLog).toHaveBeenCalledWith({
      userId: 'db-user-1',
      action: ACTIVITY_ACTIONS.USER_LOGOUT,
      entityType: ENTITY_TYPES.USER,
      entityId: 'db-user-1',
    })
  })

  it('a signOut error gives the generic error, with no Supabase detail, no USER_LOGOUT', async () => {
    signOut.mockImplementation(async () => ({ error: { message: 'secret detail from supabase' } }))
    const result = await handleSwitchAccountLogoutAction()
    expect(result.hasError).toBe(true)
    expect(result.message).toBe(AUTH_ERROR_MESSAGES.GENERIC_ERROR)
    expect(result.message).not.toContain('secret detail')
    expect(fireLog).not.toHaveBeenCalled()
  })

  it('without a session it still signs out locally and logs nothing', async () => {
    getAuthUser.mockImplementation(async () => null)
    const result = await handleSwitchAccountLogoutAction()
    expect(result.hasError).toBe(false)
    expect(signOut.mock.calls[0]).toEqual([{ scope: 'local' }])
    expect(getUserBySupabaseId).not.toHaveBeenCalled()
    expect(fireLog).not.toHaveBeenCalled()
  })

  it('a failing user lookup does not stop the logout (and logs nothing)', async () => {
    getUserBySupabaseId.mockImplementation(async () => {
      throw new Error('db down')
    })
    const result = await handleSwitchAccountLogoutAction()
    expect(result.hasError).toBe(false)
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(fireLog).not.toHaveBeenCalled()
  })
})

describe('handleLogoutAction stays global next to it', () => {
  it('still calls signOut() with no options', async () => {
    await handleLogoutAction()
    expect(signOut.mock.calls[0]).toEqual([])
  })

  it('they are different functions with a different scope', async () => {
    await handleLogoutAction()
    await handleSwitchAccountLogoutAction()
    expect(handleSwitchAccountLogoutAction).not.toBe(handleLogoutAction)
    expect(signOut.mock.calls).toEqual([[], [{ scope: 'local' }]])
  })
})
