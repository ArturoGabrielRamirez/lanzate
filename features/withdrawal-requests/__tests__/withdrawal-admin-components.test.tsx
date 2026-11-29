/**
 * The withdrawal requests panel components, with the real Spanish messages.
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { cleanup, render } from '@/__tests__/helpers/render-with-intl'
import { OrdersViewToggle } from '@/features/withdrawal-requests/components/orders-view-toggle'
import { WithdrawalRequestDetail } from '@/features/withdrawal-requests/components/withdrawal-request-detail'
import { WithdrawalRequestListContainer } from '@/features/withdrawal-requests/components/withdrawal-request-list-container'
import type {
  WithdrawalOrderSummary,
  WithdrawalRequestDetail as Detail,
  WithdrawalRequestListItem,
} from '@/features/withdrawal-requests/types/withdrawal-admin.types'

afterEach(cleanup)

const request: WithdrawalRequestListItem = {
  id: 'req-1',
  code: 'ARR-ABCDEFGH',
  customerName: 'Ana Pérez',
  customerEmail: 'ana@mail.com',
  status: 'RECEIVED',
  isLate: false,
  createdAt: '2026-11-25T12:00:00.000Z',
  orderId: 'order-1',
  orderNumber: 12,
  linkKind: 'VERIFIED',
  orderUnpaid: false,
  unanswered: false,
}

const order: WithdrawalOrderSummary = {
  id: 'order-1',
  saleNumber: 12,
  total: 15000,
  currency: 'ARS',
  createdAt: '2026-11-20T12:00:00.000Z',
  completedAt: null,
  customerEmail: 'ana@mail.com',
  paymentStatus: 'PAID',
}

const detail: Detail = {
  ...request,
  comment: 'Me quedó chico',
  orderReference: '12',
  rejectionReason: null,
  respondedAt: null,
  order,
  candidateOrders: [],
}

describe('OrdersViewToggle', () => {
  it('marks the active view and shows the open count on the tab', () => {
    const { getByRole } = render(<OrdersViewToggle subdomain="mitienda" active="withdrawals" openWithdrawals={2} />)
    expect(getByRole('button', { name: 'Arrepentimientos (2)' }).getAttribute('aria-pressed')).toBe('true')
    expect(getByRole('button', { name: 'Pedidos' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('shows the plain label when nothing is waiting', () => {
    const { getByRole } = render(<OrdersViewToggle subdomain="mitienda" active="orders" openWithdrawals={0} />)
    expect(getByRole('button', { name: 'Arrepentimientos' })).toBeTruthy()
  })
})

describe('WithdrawalRequestListContainer', () => {
  it('shows each request with its code, buyer and state', () => {
    const { getAllByText, getByText } = render(<WithdrawalRequestListContainer requests={[request]} total={1} page={1} pageSize={10} scope="all" subdomain="mitienda" />)
    expect(getByText('ARR-ABCDEFGH')).toBeTruthy()
    expect(getAllByText(/Ana Pérez/).length).toBeGreaterThan(0)
    // "Recibida" is the state badge and also the date column's header
    expect(getAllByText('Recibida')).toHaveLength(2)
  })

  it('flags an unanswered, late request', () => {
    const { getByText } = render(
      <WithdrawalRequestListContainer requests={[{ ...request, unanswered: true, isLate: true }]} total={1} page={1} pageSize={10} scope="all" subdomain="mitienda" />,
    )
    expect(getByText('Sin respuesta +24 h')).toBeTruthy()
    expect(getByText('Fuera de plazo')).toBeTruthy()
  })

  it('shows the empty state without requests', () => {
    const { getByText } = render(<WithdrawalRequestListContainer requests={[]} total={0} page={1} pageSize={10} scope="all" subdomain="mitienda" />)
    expect(getByText('Todavía no hay solicitudes de arrepentimiento')).toBeTruthy()
  })
})

describe('WithdrawalRequestDetail', () => {
  it('shows the buyer, the comment and the linked order', () => {
    const { getByText } = render(<WithdrawalRequestDetail detail={detail} subdomain="mitienda" />)
    expect(getByText('Ana Pérez')).toBeTruthy()
    expect(getByText('Me quedó chico')).toBeTruthy()
    expect(getByText('#0012')).toBeTruthy()
  })

  it('offers the other orders of the email when none is linked', () => {
    const { getByText, queryByText } = render(
      <WithdrawalRequestDetail
        detail={{ ...detail, orderId: null, orderNumber: null, linkKind: 'NONE', order: null, candidateOrders: [order] }}
        subdomain="mitienda"
      />,
    )
    expect(getByText('Pedidos online con este email')).toBeTruthy()
    expect(queryByText(/No encontramos un pedido de este comprador/)).toBeTruthy()
  })

  it('warns when the order was placed with another email', () => {
    const { getAllByText } = render(<WithdrawalRequestDetail detail={{ ...detail, linkKind: 'EMAIL_MISMATCH' }} subdomain="mitienda" />)
    expect(getAllByText(/Email distinto al del pedido/).length).toBeGreaterThan(0)
  })

  it('warns that a linked order was not paid', () => {
    const { getAllByText } = render(<WithdrawalRequestDetail detail={{ ...detail, orderUnpaid: true, order: { ...order, paymentStatus: 'UNPAID' } }} subdomain="mitienda" />)
    expect(getAllByText(/Pedido sin pagar/).length).toBeGreaterThan(0)
    expect(getAllByText(/nada para devolver/).length).toBeGreaterThan(0)
  })
})

describe('WithdrawalRequestListContainer with an unpaid order', () => {
  it('flags the request whose order was not paid', () => {
    const { getByText } = render(<WithdrawalRequestListContainer requests={[{ ...request, orderUnpaid: true }]} total={1} page={1} pageSize={10} scope="all" subdomain="mitienda" />)
    expect(getByText('Pedido sin pagar')).toBeTruthy()
  })
})
