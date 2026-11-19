/**
 * Order detail: "Reembolsar" only for whoever can refund (stage 20 manual test)
 *
 * A cashier without "Procesar reembolsos" saw the button and the dialog, and
 * the server answered "Tienda no encontrada" on confirm. The actions card now
 * offers the button, and the R shortcut, only with the permission and while
 * there is something left to give back.
 */

import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'
import * as realNavigation from 'next/navigation'

import { render } from '@/__tests__/helpers/render-with-intl'
import type { OrderDetailActionsCardProps } from '@/features/sales/types/order-detail.types'
import messages from '@/messages/es.json'

// The first render also pays the dynamic import: slow when the runner is busy
setDefaultTimeout(30000)

// ── Server actions the card's dialogs import (each would need a request and a database) ──
const ok = async () => ({ hasError: false, message: '', payload: null })
mock.module('@/features/sales/actions/create-order-refund.action', () => ({ createOrderRefundAction: mock(ok) }))
mock.module('@/features/sales/actions/cancel-order.action', () => ({ cancelOrderAction: mock(ok) }))
mock.module('@/features/sales/actions/reopen-cancelled-order.action', () => ({ reopenCancelledOrderAction: mock(ok) }))
mock.module('@/features/sales/actions/assign-order-refund-items.action', () => ({ assignOrderRefundItemsAction: mock(ok) }))
mock.module('@/features/sales/actions/get-refund-return-branch-options.action', () => ({
  getRefundReturnBranchOptionsAction: mock(async () => ({ hasError: false, message: '', payload: { required: false, branches: [], suggestedBranchId: null } })),
}))
mock.module('@/features/marketplace/actions/process-mp-refund.action', () => ({ processMpRefundAction: mock(ok) }))
mock.module('@/features/marketplace/actions/get-mp-payment-payer.action', () => ({ getMpPaymentPayerAction: mock(ok) }))
mock.module('@/features/cash-registers/actions/get-refund-cash-check.action', () => ({
  getRefundCashCheckAction: mock(async () => ({ hasError: false, message: '', payload: { exceedsExpected: false } })),
}))
// Outside the app router usePathname has no value; the rest of the module stays real
mock.module('next/navigation', () => ({
  ...realNavigation,
  usePathname: () => '/es/stores/test/orders/order-1',
}))

const REFUND_LABEL = messages.orders.detail.actions.refund
const REFUND_TITLE = messages.orders.detail.actions.refund

function props(overrides: Partial<OrderDetailActionsCardProps> = {}): OrderDetailActionsCardProps {
  return {
    orderId: 'order-1',
    lifecycleStatus: 'COMPLETED',
    refundableAmount: 1000,
    currency: 'ARS',
    canProcessRefunds: true,
    refundableEntries: [
      { orderPaymentId: 'pay-1', method: 'CASH', amount: 1000, mpPaymentId: null, remainingAmount: 1000, alreadyRefunded: false, pendingRefundAmount: null },
    ],
    refundLines: [],
    hasSucceededRefund: false,
    panelRefunds: [],
    hasHandedOverGoods: false,
    reopen: null,
    ...overrides,
  }
}

async function renderCard(overrides: Partial<OrderDetailActionsCardProps> = {}) {
  const { OrderDetailActionsCard } = await import('@/features/sales/components/order-detail/order-detail-actions-card')
  return render(<OrderDetailActionsCard {...props(overrides)} />)
}

const refundButton = (view: Awaited<ReturnType<typeof renderCard>>) =>
  view.queryAllByRole('button').find((b) => b.textContent?.startsWith(REFUND_LABEL)) ?? null

const pressR = () => act(() => {
  document.dispatchEvent(new CustomEvent('order-detail:refund'))
})

afterEach(cleanup)

describe('OrderDetailActionsCard — refund permission', () => {
  it('shows "Reembolsar" with the permission and a balance left', async () => {
    const view = await renderCard()
    expect(refundButton(view)).not.toBeNull()
  })

  it('hides "Reembolsar" without "Procesar reembolsos"', async () => {
    const view = await renderCard({ canProcessRefunds: false })
    expect(refundButton(view)).toBeNull()
  })

  it('hides "Reembolsar" when nothing is left to give back', async () => {
    const view = await renderCard({ refundableAmount: 0 })
    expect(refundButton(view)).toBeNull()
  })

  it('the R shortcut does not open the dialog without the permission', async () => {
    const view = await renderCard({ canProcessRefunds: false })
    pressR()
    expect(view.queryByRole('dialog')).toBeNull()
  })

  it('the R shortcut opens the dialog with the permission', async () => {
    const view = await renderCard()
    pressR()
    const dialog = await view.findByRole('dialog')
    expect(dialog.textContent).toContain(REFUND_TITLE)
  })
})
