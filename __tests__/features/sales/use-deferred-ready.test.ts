/**
 * useDeferredReady
 *
 * `true` only after `ready` is true AND an idle moment passed (`requestIdleCallback`, or a short
 * timeout where it does not exist). Once `true` it stays `true`. It asks for the idle moment once
 * and cancels it on unmount.
 */

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { useDeferredReady } from '@/features/sales/hooks/use-deferred-ready'

type IdleCallback = () => void
const win = window as unknown as {
  requestIdleCallback?: (cb: IdleCallback, options?: { timeout: number }) => number
  cancelIdleCallback?: (id: number) => void
}

let idleQueue: Map<number, IdleCallback>
let nextId: number
const original = { request: win.requestIdleCallback, cancel: win.cancelIdleCallback }

const requestIdleCallback = mock((cb: IdleCallback) => {
  const id = nextId++
  idleQueue.set(id, cb)
  return id
})
const cancelIdleCallback = mock((id: number) => {
  idleQueue.delete(id)
})

function runIdle() {
  const callbacks = [...idleQueue.values()]
  idleQueue.clear()
  act(() => callbacks.forEach((cb) => cb()))
}

beforeEach(() => {
  idleQueue = new Map()
  nextId = 1
  requestIdleCallback.mockClear()
  cancelIdleCallback.mockClear()
  win.requestIdleCallback = requestIdleCallback
  win.cancelIdleCallback = cancelIdleCallback
})

afterEach(() => {
  cleanup()
  win.requestIdleCallback = original.request
  win.cancelIdleCallback = original.cancel
})

describe('useDeferredReady', () => {
  it('not ready: false, and no idle callback is asked for', () => {
    const { result } = renderHook(() => useDeferredReady(false))

    expect(result.current).toBe(false)
    expect(requestIdleCallback).not.toHaveBeenCalled()
  })

  it('ready: still false until the idle moment, then true', () => {
    const { result } = renderHook(() => useDeferredReady(true))

    expect(result.current).toBe(false)
    expect(requestIdleCallback).toHaveBeenCalledTimes(1)

    runIdle()
    expect(result.current).toBe(true)
  })

  it('becoming ready later starts the wait then', () => {
    const { result, rerender } = renderHook(({ ready }) => useDeferredReady(ready), { initialProps: { ready: false } })
    expect(requestIdleCallback).not.toHaveBeenCalled()

    rerender({ ready: true })
    expect(result.current).toBe(false)
    runIdle()
    expect(result.current).toBe(true)
  })

  it('once true it stays true, and asks for the idle moment only once', () => {
    const { result, rerender } = renderHook(({ ready }) => useDeferredReady(ready), { initialProps: { ready: true } })
    runIdle()
    expect(result.current).toBe(true)

    rerender({ ready: false })
    rerender({ ready: true })

    expect(result.current).toBe(true)
    expect(requestIdleCallback).toHaveBeenCalledTimes(1)
  })

  it('unmounting before the idle moment cancels it', () => {
    const { unmount } = renderHook(() => useDeferredReady(true))
    unmount()

    expect(cancelIdleCallback).toHaveBeenCalledTimes(1)
    expect(idleQueue.size).toBe(0)
  })

  it('without requestIdleCallback it falls back to a short timeout', async () => {
    win.requestIdleCallback = undefined
    win.cancelIdleCallback = undefined

    const { result } = renderHook(() => useDeferredReady(true))
    expect(result.current).toBe(false)

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 300))
    })
    expect(result.current).toBe(true)
  })
})
