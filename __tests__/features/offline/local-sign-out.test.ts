import { afterAll, beforeAll, beforeEach, describe, expect, it, mock } from 'bun:test'

const stopAutoRefresh = mock(() => {})
mock.module('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { stopAutoRefresh } }),
}))

const { localSignOut } = await import('@/features/offline/utils/local-sign-out')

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

beforeEach(() => {
  stopAutoRefresh.mockClear()
  window.localStorage.clear()
  document.cookie.split(';').forEach((part) => {
    const name = part.split('=', 1)[0]?.trim()
    if (name) document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`
  })
})

describe('localSignOut', () => {
  it('stops refresh before clearing auth cookies and localStorage keys', () => {
    const order: string[] = []
    stopAutoRefresh.mockImplementation(() => order.push('stop'))
    const originalRemoveItem = localStorage.removeItem.bind(localStorage)
    localStorage.removeItem = ((key: string) => {
      if (key.startsWith('sb-')) order.push(`remove:${key}`)
      originalRemoveItem(key)
    }) as typeof localStorage.removeItem

    document.cookie = 'sb-project-auth-token.0=one;path=/'
    document.cookie = 'sb-project-auth-token.1=two;path=/'
    document.cookie = 'theme=dark;path=/'
    localStorage.setItem('sb-project-auth-token.0', 'one')
    localStorage.setItem('sb-project-auth-token-code-verifier', 'verifier')
    localStorage.setItem('theme', 'dark')

    localSignOut()

    expect(stopAutoRefresh).toHaveBeenCalledTimes(1)
    expect(order[0]).toBe('stop')
    expect(document.cookie).not.toContain('sb-project-auth-token')
    expect(localStorage.getItem('sb-project-auth-token.0')).toBeNull()
    expect(localStorage.getItem('sb-project-auth-token-code-verifier')).toBeNull()
    expect(localStorage.getItem('theme')).toBe('dark')
  })
})
