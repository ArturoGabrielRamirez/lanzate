/**
 * useOfflineWriteGuard Tests (offline stage 6)
 *
 * For the buttons of the saved home pages that write to the server: with a connection nothing is disabled and there is
 * no tooltip; without one it is offline with the tooltip "Necesita conexión" (es) / "Needs a connection" (en).
 */

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { NextIntlClientProvider } from 'next-intl'


import { useOfflineWriteGuard } from '@/features/offline/hooks/use-offline-write-guard'
import en from '@/messages/en.json'
import es from '@/messages/es.json'

import type { ReactNode } from 'react'

let onLine = true
const original = Object.getOwnPropertyDescriptor(navigator, 'onLine')

beforeEach(() => {
  onLine = true
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => onLine })
})

afterEach(() => {
  cleanup()
  if (original) Object.defineProperty(navigator, 'onLine', original)
  else delete (navigator as unknown as Record<string, unknown>).onLine
})

const wrapperFor = (locale: 'es' | 'en') =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <NextIntlClientProvider locale={locale} messages={locale === 'es' ? es : en} timeZone="America/Argentina/Buenos_Aires">
        {children}
      </NextIntlClientProvider>
    )
  }

describe('useOfflineWriteGuard', () => {
  it('with a connection: not offline, no tooltip', () => {
    const { result } = renderHook(() => useOfflineWriteGuard(), { wrapper: wrapperFor('es') })

    expect(result.current).toEqual({ isOffline: false, tooltip: undefined })
  })

  it('without a connection: offline with the tooltip (es)', () => {
    onLine = false
    const { result } = renderHook(() => useOfflineWriteGuard(), { wrapper: wrapperFor('es') })

    expect(result.current.isOffline).toBe(true)
    expect(result.current.tooltip).toBe(es.offline.saved.needsConnection)
  })

  it('without a connection: the tooltip in English', () => {
    onLine = false
    const { result } = renderHook(() => useOfflineWriteGuard(), { wrapper: wrapperFor('en') })

    expect(result.current.tooltip).toBe(en.offline.saved.needsConnection)
    expect(en.offline.saved.needsConnection).not.toBe(es.offline.saved.needsConnection)
  })

  it('follows the connection: offline then online again', () => {
    const { result } = renderHook(() => useOfflineWriteGuard(), { wrapper: wrapperFor('es') })

    act(() => {
      onLine = false
      window.dispatchEvent(new Event('offline'))
    })
    expect(result.current.isOffline).toBe(true)

    act(() => {
      onLine = true
      window.dispatchEvent(new Event('online'))
    })
    expect(result.current).toEqual({ isOffline: false, tooltip: undefined })
  })
})
