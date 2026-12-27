/**
 * preloadPosLazyDialogs (fast-load stage 5)
 *
 * `next/dynamic` is replaced by a stub that keeps each loader, and the eight lazy modules by
 * counted stubs, so the test sees which `import()` ran. The module under test keeps a module-level
 * "already preloaded" flag, so every test loads a fresh copy of it (query string in the specifier).
 *
 * - it asks for all 8 chunks;
 * - it is idempotent: a second call imports nothing;
 * - a loader that rejects is swallowed (no unhandled rejection, no exception) and the others still run;
 * - the page exports one component per lazy dialog.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

const MODULES: Array<[string, string]> = [
  ['@/features/sales/components/checkout-form/pos-checkout-form-dialog', 'PosCheckoutFormDialog'],
  ['@/features/cash-registers/components/pos/open-cash-shift-dialog', 'OpenCashShiftDialog'],
  ['@/features/cash-registers/components/pos/close-cash-shift-dialog', 'CloseCashShiftDialog'],
  ['@/features/cash-registers/components/pos/cash-movement-dialog', 'CashMovementDialog'],
  ['@/features/cash-registers/components/supplier-payments/pay-supplier-payment-dialog', 'PaySupplierPaymentDialog'],
  ['@/features/sales/components/pos-last-orders-drawer', 'PosLastOrdersDrawer'],
  ['@/features/sales/components/pos-offline-queue-drawer', 'PosOfflineQueueDrawer'],
  ['@/features/cash-registers/components/pos/pos-cash-shift-panel', 'PosCashShiftPanel'],
]

let imported: string[] = []
let failing: string | 'all' | null = null
const loaders: Array<() => Promise<unknown>> = []

mock.module('next/dynamic', () => ({
  default: (loader: () => Promise<unknown>) => {
    loaders.push(loader)
    return function LazyStub() {
      return null
    }
  },
}))

function registerModules() {
  for (const [path, name] of MODULES) {
    mock.module(path, () => {
      if (failing === name || failing === 'all') {
        imported.push(name)
        throw new Error(`chunk ${name} failed`)
      }
      // The loader reads the component off the module each time it runs, so the getter counts its calls
      return {
        get [name]() {
          imported.push(name)
          return function Stub() { return null }
        },
      }
    })
  }
}

let unhandled: unknown[] = []
const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
let seq = 0

async function freshModule() {
  seq += 1
  return (await import(`@/features/sales/components/pos-lazy-dialogs?case=${seq}`)) as typeof import('@/features/sales/components/pos-lazy-dialogs')
}

/** Lets pending promise chains (the `.then`/`.catch` of each import) settle. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 20))

beforeEach(() => {
  imported = []
  failing = null
  loaders.length = 0
  unhandled = []
  registerModules()
  process.on('unhandledRejection', onUnhandled)
})

afterEach(() => {
  process.off('unhandledRejection', onUnhandled)
})

describe('preloadPosLazyDialogs', () => {
  it('does nothing until it is called (the chunks load on first render, not on import)', async () => {
    await freshModule()
    await flush()
    expect(imported).toEqual([])
  })

  it('imports all 8 lazy modules', async () => {
    const { preloadPosLazyDialogs } = await freshModule()
    preloadPosLazyDialogs()
    await flush()

    expect([...imported].sort()).toEqual(MODULES.map(([, name]) => name).sort())
    expect(imported).toHaveLength(8)
  })

  // Module registries cache imports, so repeated `import()` cannot be counted from the module side.
  // The preload attaches one `.catch` per loader, synchronously, so those calls are counted instead.
  it('is idempotent: a second call starts no new load (and the count sees the first one: 8 loaders)', async () => {
    const { preloadPosLazyDialogs } = await freshModule()
    const originalCatch = Promise.prototype.catch
    let catches = 0
    Promise.prototype.catch = function patched(this: Promise<unknown>, ...args: Parameters<typeof originalCatch>) {
      catches += 1
      return originalCatch.apply(this, args)
    } as typeof originalCatch
    try {
      preloadPosLazyDialogs()
      const first = catches
      preloadPosLazyDialogs()
      preloadPosLazyDialogs()
      expect(first).toBe(8)
      expect(catches).toBe(8)
    } finally {
      Promise.prototype.catch = originalCatch
    }
    await flush()
    expect(imported).toHaveLength(8)
  })

  it('a loader that rejects is swallowed: no exception, no unhandled rejection, the others still load', async () => {
    failing = 'PosLastOrdersDrawer'
    const { preloadPosLazyDialogs } = await freshModule()

    expect(() => preloadPosLazyDialogs()).not.toThrow()
    await flush()

    expect(unhandled).toEqual([])
    expect(imported).toHaveLength(8)
  })

  it('exports one dynamic component per lazy dialog, each with its own loader', async () => {
    const mod = await freshModule()

    expect(loaders).toHaveLength(8)
    for (const [, name] of MODULES) {
      expect(typeof (mod as Record<string, unknown>)[name]).toBe('function')
    }
    // The loaders handed to `dynamic` resolve to the component of each module
    const resolved = await Promise.all(loaders.map((load) => load()))
    expect(resolved.every((component) => typeof component === 'function')).toBe(true)
  })
})
