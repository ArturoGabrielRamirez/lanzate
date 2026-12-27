/**
 * useIsOnline (offline stage 4)
 *
 * navigator.onLine at the start, the online/offline events update it, the server snapshot is `true`
 * (hydration never starts from a false "no connection"), and the listeners are removed on unmount.
 */

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'

import { useIsOnline } from '@/features/offline/hooks/use-is-online'

let onLine = true
const original = Object.getOwnPropertyDescriptor(navigator, 'onLine')

function setOnLine(value: boolean) {
  onLine = value
}

beforeEach(() => {
  onLine = true
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => onLine })
})

afterEach(() => {
  cleanup()
  if (original) Object.defineProperty(navigator, 'onLine', original)
  else delete (navigator as unknown as Record<string, unknown>).onLine
})

describe('useIsOnline', () => {
  it('starts from navigator.onLine = true', () => {
    const { result } = renderHook(() => useIsOnline())
    expect(result.current).toBe(true)
  })

  it('starts from navigator.onLine = false', () => {
    setOnLine(false)
    const { result } = renderHook(() => useIsOnline())
    expect(result.current).toBe(false)
  })

  it('follows the offline and online events', () => {
    const { result } = renderHook(() => useIsOnline())

    act(() => {
      setOnLine(false)
      window.dispatchEvent(new Event('offline'))
    })
    expect(result.current).toBe(false)

    act(() => {
      setOnLine(true)
      window.dispatchEvent(new Event('online'))
    })
    expect(result.current).toBe(true)
  })

  it('the server snapshot is true even when the browser would say false', () => {
    setOnLine(false)
    function Probe() {
      return createElement('span', null, String(useIsOnline()))
    }
    expect(renderToString(createElement(Probe))).toContain('true')
  })

  it('subscribes to online and offline and removes both listeners on unmount', () => {
    const add = spyOn(window, 'addEventListener')
    const remove = spyOn(window, 'removeEventListener')
    const { unmount } = renderHook(() => useIsOnline())

    const added = add.mock.calls.map((call) => call[0]).filter((name) => name === 'online' || name === 'offline')
    expect(added.sort()).toEqual(['offline', 'online'])

    unmount()

    const removed = remove.mock.calls.map((call) => call[0]).filter((name) => name === 'online' || name === 'offline')
    expect(removed.sort()).toEqual(['offline', 'online'])
    add.mockRestore()
    remove.mockRestore()
  })

  it('after unmount an event changes nothing and does not fail', () => {
    const { result, unmount } = renderHook(() => useIsOnline())
    unmount()
    expect(() => {
      setOnLine(false)
      window.dispatchEvent(new Event('offline'))
    }).not.toThrow()
    expect(result.current).toBe(true)
  })
})
