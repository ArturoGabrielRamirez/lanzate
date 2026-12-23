/**
 * Store Continue Page Tests
 *
 * The "Continue as..." page (spec 4.2 and 6). Only what is drawn and what it
 * does: with a `redirect` it calls Next's `redirect()` and draws nothing; with a
 * `view` it draws the store, the account, "Continue as" (a plain <a> to `issue`,
 * no Link, so nothing prefetches it), "Use another account" with its warning,
 * and "Cancel and back to the store". The page is an async server component: it
 * is awaited and its element rendered. The view service, `redirect` and the
 * server translations (same Spanish messages as the app) are mocked; the
 * landing frame (BlueprintFrame, SectionShell, MotionScope, Reveal) is real.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { createTranslator } from 'next-intl'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'
import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl'
import type { StoreContinueView, StoreContinueViewResult } from '@/features/auth/types/store-session.types'
import messages from '@/messages/es.json'

const getStoreContinueViewService = mock(async (_locale: string, _query: Record<string, string | undefined>): Promise<StoreContinueViewResult> => ({ redirect: '/' }))
const redirect = mock((url: string): never => {
  throw new Error(`NEXT_REDIRECT:${url}`)
})
const handleSwitchAccountLogoutAction = mock(async () => ({ hasError: false, message: 'ok', payload: null }))

mock.module('@/features/auth/services/get-store-continue-view.service', () => ({ getStoreContinueViewService }))
mock.module('next/navigation', () => ({ redirect }))
mock.module('next-intl/server', () => ({
  getTranslations: async (namespace: string) => createTranslator({ locale: 'es', messages, namespace: namespace as never }),
}))
mock.module('@/features/auth/actions', () =>
  mockBarrelExports('features/auth/actions/index.ts', { handleSwitchAccountLogoutAction }),
)
mock.module('sonner', () => ({ toast: { error: mock(() => {}), success: mock(() => {}) } }))

const { default: StoreContinuePage, generateMetadata } = await import('@/app/[locale]/(public)/store-session/continue/page')

const CONTINUE_URL = 'http://localhost:3000/auth/store-session/issue?host=test.localhost%3A3000&sh=abc&next=%2Fes%2Fs%2Ftest&locale=es&page=login'
const LOGIN_URL = `http://localhost:3000/es/login?redirect=${encodeURIComponent(CONTINUE_URL)}`
const BACK_URL = 'http://test.localhost:3000/es'

function view(overrides: Partial<StoreContinueView> = {}): StoreContinueView {
  return {
    store: { name: 'Tienda de prueba', logoUrl: null, logoCrop: null },
    account: { username: 'maria', email: 'maria@example.com', avatarUrl: null },
    continueUrl: CONTINUE_URL,
    loginUrl: LOGIN_URL,
    backToStoreUrl: BACK_URL,
    locale: 'es',
    ...overrides,
  }
}

async function renderPage(
  result: StoreContinueViewResult,
  rawQuery: Record<string, string | string[] | undefined> = { host: 'test.localhost:3000', sh: 'abc' },
) {
  getStoreContinueViewService.mockImplementation(async () => result)
  const element = await StoreContinuePage({
    params: Promise.resolve({ locale: 'es' }),
    searchParams: Promise.resolve(rawQuery),
  })
  return render(element)
}

beforeEach(() => {
  getStoreContinueViewService.mockReset()
  redirect.mockClear()
})

afterEach(cleanup)

describe('StoreContinuePage - redirect', () => {
  it('a redirect result calls redirect() with that address and draws nothing', async () => {
    getStoreContinueViewService.mockImplementation(async () => ({ redirect: 'http://localhost:3000/es' }))
    let thrown: unknown
    try {
      await StoreContinuePage({ params: Promise.resolve({ locale: 'es' }), searchParams: Promise.resolve({}) })
    } catch (error) {
      thrown = error
    }
    expect(redirect).toHaveBeenCalledTimes(1)
    expect(redirect).toHaveBeenCalledWith('http://localhost:3000/es')
    // redirect() throws in Next; the page does not swallow it
    expect((thrown as Error).message).toBe('NEXT_REDIRECT:http://localhost:3000/es')
  })

  it('does not call redirect() when there is a view', async () => {
    await renderPage({ view: view() })
    expect(redirect).not.toHaveBeenCalled()
  })
})

describe('StoreContinuePage - what is read from the request', () => {
  it('passes the locale of the path and the query, taking the first of a repeated param, to the service', async () => {
    await renderPage({ view: view() }, { host: ['test.localhost:3000', 'evil.com'], sh: 'abc', next: undefined })
    expect(getStoreContinueViewService).toHaveBeenCalledTimes(1)
    const [locale, query] = getStoreContinueViewService.mock.calls[0]
    expect(locale).toBe('es')
    expect(query.host).toBe('test.localhost:3000')
    expect(query.sh).toBe('abc')
    expect(query.next).toBeUndefined()
  })
})

describe('StoreContinuePage - with a view', () => {
  it('shows the store (the banner with its name) and the account (username and email)', async () => {
    await renderPage({ view: view() })
    expect(screen.getByText('¿Con qué cuenta querés entrar a Tienda de prueba?')).toBeTruthy()
    expect(screen.getByText('maria')).toBeTruthy()
    expect(screen.getByText('maria@example.com')).toBeTruthy()
  })

  it('an account without email: the email line is not drawn', async () => {
    const { container } = await renderPage({ view: view({ account: { username: 'maria', email: null, avatarUrl: null } }) })
    expect(container.textContent).not.toContain('@')
    expect(screen.getByText('maria')).toBeTruthy()
  })

  it('"Continue as" is a plain link (<a>) to the address of issue, without choose', async () => {
    await renderPage({ view: view() })
    const link = screen.getByRole('link', { name: 'Continuar como maria' })
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe(CONTINUE_URL)
    expect(link.getAttribute('href')).not.toContain('choose')
    // (The initial focus on this link is not asserted: happy-dom does not run React's autoFocus; it is in the manual steps)
    // A <button> or a Link here would be wrong: nothing may prefetch `issue`
    expect(screen.queryByRole('button', { name: 'Continuar como maria' })).toBeNull()
  })

  it('"Use another account" is a button, with the warning and the store name', async () => {
    await renderPage({ view: view() })
    expect(screen.getByRole('button', { name: 'Usar otra cuenta' })).toBeTruthy()
    const warning = screen.getByRole('status')
    expect(warning.textContent).toContain('Tienda de prueba')
    expect(warning.textContent).toContain('en este navegador')
  })

  it('"Cancel and back to the store" is a plain link to the home of the store', async () => {
    await renderPage({ view: view() })
    const link = screen.getByRole('link', { name: 'Cancelar y volver a la tienda' })
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe(BACK_URL)
  })

  it('the only two links are Continue and Cancel (no other way into issue)', async () => {
    const { container } = await renderPage({ view: view() })
    const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual([CONTINUE_URL, BACK_URL])
  })

  it('a store name with HTML is shown as text, never as HTML', async () => {
    const name = '<b>Hola</b> tienda'
    const { container } = await renderPage({ view: view({ store: { name, logoUrl: null, logoCrop: null } }) })
    expect(container.querySelector('b')).toBeNull()
    expect(container.textContent).toContain(name)
  })

  it('an account without a username keeps the page alive (fallback initial "?")', async () => {
    await renderPage({ view: view({ account: { username: '', email: null, avatarUrl: null } }) })
    expect(screen.getByRole('button', { name: 'Usar otra cuenta' })).toBeTruthy()
  })
})

describe('StoreContinuePage - metadata', () => {
  it('title, no indexing and no referrer (the address carries `sh`)', async () => {
    const metadata = await generateMetadata()
    expect(metadata.title).toBe('Elegir cuenta')
    expect(metadata.referrer).toBe('no-referrer')
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })
})
