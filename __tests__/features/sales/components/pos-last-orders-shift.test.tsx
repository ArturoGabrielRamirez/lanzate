/**
 * "Últimas ventas" with a cash shift (cash registers stage 12, spec §6.1, S1)
 *
 * - The drawer, empty: "Todavía no hay ventas en este turno" with a shift,
 *   "No hay ventas hoy" without one; it passes `cashShiftId` to its hook.
 *
 * The hook is mocked (its own tests are in pos-last-orders-hooks.test.tsx);
 * the sheet/drawer shell is replaced by a pass-through (Radix needs DOM APIs
 * happy-dom lacks). Texts come from the real messages.
 */

import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'


import { render } from '@/__tests__/helpers/render-with-intl'
import type { PosLastOrderDrawerRow } from '@/features/sales/types/pos.types'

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

beforeEach(() => {
  drawerHook = { orders: [], isPending: false, refresh: () => {} }
  drawerHookCalls.length = 0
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
