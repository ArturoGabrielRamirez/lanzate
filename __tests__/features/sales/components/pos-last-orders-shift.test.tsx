/**
 * "Últimas ventas" with a cash shift (cash registers stage 12, spec §6.1, S1)
 *
 * - The drawer, empty: "Todavía no hay ventas en este turno" with a shift,
 *   "No hay ventas hoy" without one; it passes `cashShiftId` to its hook.
 * - The widget: skeletons only on the first load (pending and no rows); a
 *   reload after a sale keeps the rows on screen. It passes `cashShiftId` to
 *   its hook.
 *
 * The hooks are mocked (their own tests are in pos-last-orders-hooks.test.tsx);
 * the sheet/drawer shell is replaced by a pass-through (Radix needs DOM APIs
 * happy-dom lacks). Texts come from the real messages.
 */

import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'


import { render } from '@/__tests__/helpers/render-with-intl'
import type { PosLastOrder, PosLastOrderDrawerRow } from '@/features/sales/types/pos.types'

import type { ReactNode } from 'react'

function Pass({ children, open }: { children?: ReactNode; open?: boolean }) {
  return open === false ? null : <div>{children}</div>
}
mock.module('@/features/global/components/sheet-drawer/sheet-drawer', () => ({
  SheetDrawer: Pass,
  SheetDrawerClose: Pass,
  SheetDrawerContent: Pass,
  SheetDrawerDescription: Pass,
  SheetDrawerFooter: Pass,
  SheetDrawerHeader: Pass,
  SheetDrawerTitle: Pass,
  SheetDrawerTrigger: Pass,
}))
mock.module('@/features/global/hooks/use-mobile', () => ({ useIsMobile: () => false }))
mock.module('@/features/marketplace/actions/get-pos-mp-recent-payments.action', () => ({
  getPosMpRecentPaymentsAction: async () => ({ hasError: true, message: '', payload: null }),
}))

let drawerHook: { orders: PosLastOrderDrawerRow[]; isPending: boolean; refresh: () => void } = { orders: [], isPending: false, refresh: () => {} }
const drawerHookCalls: unknown[][] = []
mock.module('@/features/sales/hooks/use-pos-last-orders-drawer', () => ({
  usePosLastOrdersDrawer: (...args: unknown[]) => { drawerHookCalls.push(args); return drawerHook },
}))

let widgetHook: { lastOrders: PosLastOrder[]; isPending: boolean; refresh: () => void } = { lastOrders: [], isPending: false, refresh: () => {} }
const widgetHookCalls: unknown[][] = []
mock.module('@/features/sales/hooks/use-pos-last-orders', () => ({
  usePosLastOrders: (...args: unknown[]) => { widgetHookCalls.push(args); return widgetHook },
}))

function widgetRow(id: string, saleNumber: number): PosLastOrder {
  return {
    id,
    saleNumber,
    customerName: null,
    total: 1500,
    currency: 'ARS',
    lifecycleStatus: 'COMPLETED',
    paymentStatus: 'PAID',
    channel: 'POS',
    itemCount: 1,
    createdAt: new Date().toISOString(),
  } as PosLastOrder
}

beforeEach(() => {
  drawerHook = { orders: [], isPending: false, refresh: () => {} }
  widgetHook = { lastOrders: [], isPending: false, refresh: () => {} }
  drawerHookCalls.length = 0
  widgetHookCalls.length = 0
})

afterEach(cleanup)

describe('PosLastOrdersDrawer — empty state', () => {
  async function renderDrawer(cashShiftId?: string | null) {
    const { PosLastOrdersDrawer } = await import('@/features/sales/components/pos-last-orders-drawer')
    return render(<PosLastOrdersDrawer storeId="store-1" subdomain="tienda" open onClose={() => {}} cashShiftId={cashShiftId} />)
  }

  it('with a shift: "Todavía no hay ventas en este turno"', async () => {
    const { container } = await renderDrawer('shift-1')

    expect(container.textContent).toContain('Todavía no hay ventas en este turno')
    expect(container.textContent).not.toContain('No hay ventas hoy')
  })

  it('without a shift: "No hay ventas hoy", as before', async () => {
    const { container } = await renderDrawer(null)

    expect(container.textContent).toContain('No hay ventas hoy')
    expect(container.textContent).not.toContain('en este turno')
  })

  it('hands the store, open and the shift id to its hook', async () => {
    await renderDrawer('shift-1')
    expect(drawerHookCalls.at(-1)).toEqual(['store-1', true, 'shift-1'])
  })

  it('without the prop, the shift id is null', async () => {
    await renderDrawer(undefined)
    expect(drawerHookCalls.at(-1)).toEqual(['store-1', true, null])
  })
})

describe('PosLastOrders (widget) — skeletons only on the first load', () => {
  async function renderWidget(cashShiftId?: string | null) {
    const { PosLastOrders } = await import('@/features/sales/components/pos-last-orders')
    return render(<PosLastOrders storeId="store-1" subdomain="tienda" onViewMore={() => {}} cashShiftId={cashShiftId} />)
  }

  it('first load (pending, no rows): skeletons', async () => {
    widgetHook = { lastOrders: [], isPending: true, refresh: () => {} }
    const { container } = await renderWidget()

    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0)
  })

  it('reloading after a sale (pending, with rows): the rows stay, no skeletons', async () => {
    widgetHook = { lastOrders: [widgetRow('o-1', 42)], isPending: true, refresh: () => {} }
    const { container } = await renderWidget()

    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBe(0)
    expect(container.textContent).toContain('#0042')
  })

  it('loaded and empty: the empty text', async () => {
    const { container } = await renderWidget()

    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBe(0)
    expect(container.textContent).toContain('Próximamente vas a ver las últimas ventas.')
  })

  it('hands the store and the shift id to its hook', async () => {
    await renderWidget('shift-1')
    expect(widgetHookCalls.at(-1)).toEqual(['store-1', 'shift-1', true])
  })

  it('not enabled yet (the POS is not ready): skeletons, and the hook is told so', async () => {
    const { PosLastOrders } = await import('@/features/sales/components/pos-last-orders')
    const { container } = render(
      <PosLastOrders storeId="store-1" subdomain="tienda" onViewMore={() => {}} cashShiftId="shift-1" enabled={false} />,
    )

    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0)
    expect(container.textContent).not.toContain('Próximamente vas a ver las últimas ventas.')
    expect(widgetHookCalls.at(-1)).toEqual(['store-1', 'shift-1', false])
  })
})
