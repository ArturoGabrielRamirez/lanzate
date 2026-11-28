/**
 * Logout Scope Tests
 *
 * Closing the session in a store closes only that store (`signOut({ scope:
 * 'local' })`, handleStoreLogoutAction). Closing it in the panel is global and
 * does NOT change: handleLogoutAction keeps calling `signOut()` with no
 * options (the default scope of Supabase is 'global'). Both log USER_LOGOUT and
 * answer with the generic error when Supabase fails. No database, no network.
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

const { handleStoreLogoutAction } = await import('@/features/auth/actions/handle-store-logout.action')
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

describe('handleStoreLogoutAction - closes only this store', () => {
  it('calls signOut with scope local', async () => {
    await handleStoreLogoutAction()

    expect(signOut).toHaveBeenCalledTimes(1)
    expect(signOut.mock.calls[0]).toEqual([{ scope: 'local' }])
  })

  it('takes no parameters: the scope is written on the server', () => {
    expect(handleStoreLogoutAction.length).toBe(0)
  })

  it('ignores whatever the browser might pass: the scope stays local', async () => {
    await (handleStoreLogoutAction as unknown as (arg: unknown) => Promise<unknown>)({ scope: 'global' })

    expect(signOut.mock.calls[0]).toEqual([{ scope: 'local' }])
  })

  it('answers with the logout success message and revalidates /', async () => {
    const result = await handleStoreLogoutAction()

    expect(result.hasError).toBe(false)
    expect(result.message).toBe(AUTH_SUCCESS_MESSAGES.LOGOUT)
    expect(revalidatePath).toHaveBeenCalledWith('/')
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

    await handleStoreLogoutAction()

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

  it('a signOut error gives the generic error, no USER_LOGOUT and no revalidation', async () => {
    signOut.mockImplementation(async () => ({ error: { message: 'secret detail from supabase' } }))

    const result = await handleStoreLogoutAction()

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(AUTH_ERROR_MESSAGES.GENERIC_ERROR)
    expect(result.message).not.toContain('secret detail')
    expect(fireLog).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('without a session it still signs out locally and logs nothing', async () => {
    getAuthUser.mockImplementation(async () => null)

    const result = await handleStoreLogoutAction()

    expect(result.hasError).toBe(false)
    expect(signOut.mock.calls[0]).toEqual([{ scope: 'local' }])
    expect(getUserBySupabaseId).not.toHaveBeenCalled()
    expect(fireLog).not.toHaveBeenCalled()
  })

  it('a failing user lookup does not stop the logout (and logs nothing)', async () => {
    getUserBySupabaseId.mockImplementation(async () => {
      throw new Error('db down')
    })

    const result = await handleStoreLogoutAction()

    expect(result.hasError).toBe(false)
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(fireLog).not.toHaveBeenCalled()
  })
})

describe('handleLogoutAction - the panel stays global (does not change)', () => {
  it('calls signOut() with NO options: Supabase closes every session of the account', async () => {
    await handleLogoutAction()

    expect(signOut).toHaveBeenCalledTimes(1)
    // No argument at all: not { scope: 'local' }, not { scope: 'global' } either
    expect(signOut.mock.calls[0]).toEqual([])
  })

  it('answers with the logout success message and revalidates /', async () => {
    const result = await handleLogoutAction()

    expect(result.hasError).toBe(false)
    expect(result.message).toBe(AUTH_SUCCESS_MESSAGES.LOGOUT)
    expect(revalidatePath).toHaveBeenCalledWith('/')
  })

  it('logs USER_LOGOUT for the user', async () => {
    await handleLogoutAction()

    expect(fireLog).toHaveBeenCalledWith({
      userId: 'db-user-1',
      action: ACTIVITY_ACTIONS.USER_LOGOUT,
      entityType: ENTITY_TYPES.USER,
      entityId: 'db-user-1',
    })
  })

  it('a signOut error gives the generic error and logs nothing', async () => {
    signOut.mockImplementation(async () => ({ error: { message: 'boom' } }))

    const result = await handleLogoutAction()

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(AUTH_ERROR_MESSAGES.GENERIC_ERROR)
    expect(fireLog).not.toHaveBeenCalled()
  })
})

describe('the two actions side by side', () => {
  it('they are different functions with a different scope', async () => {
    expect(handleStoreLogoutAction).not.toBe(handleLogoutAction)

    await handleLogoutAction()
    await handleStoreLogoutAction()

    expect(signOut.mock.calls).toEqual([[], [{ scope: 'local' }]])
  })
})
