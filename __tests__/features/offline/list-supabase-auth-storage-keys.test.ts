import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test'

import { listSupabaseAuthStorageKeys } from '@/features/offline/utils/list-supabase-auth-storage-keys'

const hadGlobalLocalStorage = 'localStorage' in globalThis

beforeAll(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: window.localStorage,
  })
})

afterAll(() => {
  if (!hadGlobalLocalStorage) {
    delete (globalThis as { localStorage?: unknown }).localStorage
  }
})

beforeEach(() => window.localStorage.clear())

describe('listSupabaseAuthStorageKeys', () => {
  it('lists auth token fragments and verifier, but not unrelated keys', () => {
    localStorage.setItem('sb-project-auth-token', 'session')
    localStorage.setItem('sb-project-auth-token.0', 'part-zero')
    localStorage.setItem('sb-project-auth-token.1', 'part-one')
    localStorage.setItem('sb-project-auth-token-code-verifier', 'verifier')
    localStorage.setItem('theme', 'dark')

    expect(listSupabaseAuthStorageKeys()).toEqual([
      'sb-project-auth-token',
      'sb-project-auth-token.0',
      'sb-project-auth-token.1',
      'sb-project-auth-token-code-verifier',
    ])
  })

  it('does not match unrelated sb keys', () => {
    localStorage.setItem('sb-project-other', 'value')

    expect(listSupabaseAuthStorageKeys()).toEqual([])
  })
})
