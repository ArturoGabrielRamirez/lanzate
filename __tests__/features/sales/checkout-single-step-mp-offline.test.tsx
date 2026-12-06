/**
 * CheckoutSingleStep: `mpOffline` = usingSavedData && !isOnline && a Mercado Pago row (offline stage 4, UI fix)
 *
 * The REAL step, provider, PaymentItem and MpDynamicQrBlock; only `useIsOnline` and the three marketplace actions (the QR
 * generation always fails, so the panel ends in its error state) are stubs.
 * - saved data, no connection, MP row: "Pago" is blue with "Sin conexión" and the QR panel shows the full notice;
 * - saved data, WITH connection, MP row: nothing changes ("Pago" not blue, the QR panel keeps the red real error);
 * - no saved data (any connection), or no MP row: never.
 */

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'
import { NextIntlClientProvider } from 'next-intl'

import { PosCheckoutProvider } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { CHECKOUT_INITIAL_VALUES } from '@/features/sales/constants/checkout-form'
import { SelectedBranchProvider } from '@/features/sales/context/selected-branch-context'
import { SelectedStoreProvider } from '@/features/sales/context/selected-store-context'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'
import messages from '@/messages/es.json'

setDefaultTimeout(15000)

let online = true
mock.module('@/features/offline/hooks/use-is-online', () => ({ useIsOnline: () => online }))
mock.module('@/features/marketplace/actions/generate-pos-mp-qr.action', () => ({
  generatePosMpQrAction: mock(async () => ({ hasError: true, payload: null })),
}))
mock.module('@/features/marketplace/actions/check-pos-mp-payment.action', () => ({
  checkPosMpPaymentAction: mock(async () => ({ hasError: true, payload: null })),
}))
mock.module('@/features/marketplace/actions/expire-pos-mp-qr.action', () => ({
  expirePosMpQrAction: mock(async () => ({ hasError: false, payload: null })),
}))
mock.module('@/features/marketplace/components/mp-transfer-candidates-list', () => ({ MpTransferCandidatesList: () => null }))

const { CheckoutSingleStep } = await import('@/features/sales/components/checkout-form/steps/checkout-single-step')

// happy-dom in this setup has no requestAnimationFrame
if (typeof globalThis.requestAnimationFrame === 'undefined') {
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0) as unknown as number) as typeof requestAnimationFrame
  globalThis.cancelAnimationFrame = ((id: number) => clearTimeout(id)) as typeof cancelAnimationFrame
}

beforeEach(() => {
  online = true
})
afterEach(cleanup)

const NOTICE = messages.offline.pos.mpNeedsConnection
const ERROR_TEXT = messages.store.sales.pos.payment.mpQr.error
const SHORT = messages.offline.pos.mpOfflineShort

function method(m: BranchPaymentMethodRow['method']): BranchPaymentMethodRow {
  return {
    id: `pm-${m}`, method: m, customKey: null, label: null, isEnabled: true, surchargeType: 'PERCENTAGE', surchargeValue: 0,
    alias: null, cbu: null, bank: null, accountHolder: null, cuit: null, aliasMp: null, paymentLink: null, internalNote: null,
    cardBrands: null, qrImageUrl: null, posShowCollectionCard: true, posShowShareButtons: true, posShowQr: true,
    posShowBrands: true, showInStorefront: true,
  }
}

function mount(opts: { usingSavedData?: boolean; row: 'MERCADOPAGO' | 'CASH' }) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <SelectedStoreProvider>
        <SelectedBranchProvider>
          <PosCheckoutProvider
            initialValues={{ ...CHECKOUT_INITIAL_VALUES, payments: [{ id: 'r1', method: opts.row, amount: '1000.00' }] }}
          >
            <CheckoutSingleStep
              orderTotal={1000}
              storeId="store-1"
              branches={[]}
              branchId="branch-1"
              showDeliveryError={false}
              branchPaymentMethods={[method('CASH'), method('MERCADOPAGO')]}
              checkoutSettings={null}
              methodsStatus="ready"
              usingSavedData={opts.usingSavedData}
              onRetryMethods={() => {}}
            />
          </PosCheckoutProvider>
        </SelectedBranchProvider>
      </SelectedStoreProvider>
    </NextIntlClientProvider>,
  )
}

/** The "Pago" summary item is the status one when it is the offline blue */
const paymentStatus = () => screen.queryAllByRole('status').filter((el) => el.textContent?.includes(SHORT))

describe('CheckoutSingleStep with Mercado Pago and saved data', () => {
  it('saved data and no connection: "Pago" blue with "Sin conexión" and the full notice in the QR panel', async () => {
    online = false
    mount({ usingSavedData: true, row: 'MERCADOPAGO' })

    const items = paymentStatus()
    expect(items).toHaveLength(1)
    expect(items[0].className).toContain('bg-blue-500/10')
    expect(items[0].textContent).toContain('MercadoPago · ' + SHORT)

    await waitFor(() => expect(screen.getAllByRole('status').some((el) => el.textContent === NOTICE)).toBe(true))
    expect(screen.queryByText(ERROR_TEXT)).toBeNull()
    expect(screen.getByRole('button', { name: 'Actualizar QR' })).toBeTruthy()
  })

  it('saved data WITH connection: "Pago" not blue and the QR panel keeps the red real error', async () => {
    online = true
    mount({ usingSavedData: true, row: 'MERCADOPAGO' })

    expect(paymentStatus()).toHaveLength(0)
    expect(screen.queryByText(SHORT, { exact: false })).toBeNull()

    const error = await screen.findByText(ERROR_TEXT)
    expect(error.className).toContain('destructive')
    expect(screen.queryByText(NOTICE)).toBeNull()
  })

  it('no saved data and no connection: never offline (red error, "Pago" not blue)', async () => {
    online = false
    mount({ usingSavedData: false, row: 'MERCADOPAGO' })

    expect(paymentStatus()).toHaveLength(0)
    expect(await screen.findByText(ERROR_TEXT)).toBeTruthy()
    expect(screen.queryByText(NOTICE)).toBeNull()
  })

  it('usingSavedData omitted and no connection: same as no saved data', async () => {
    online = false
    mount({ row: 'MERCADOPAGO' })

    expect(paymentStatus()).toHaveLength(0)
    expect(await screen.findByText(ERROR_TEXT)).toBeTruthy()
  })

  it('saved data, no connection, but no Mercado Pago row: "Pago" not blue and no QR panel', async () => {
    online = false
    mount({ usingSavedData: true, row: 'CASH' })

    expect(paymentStatus()).toHaveLength(0)
    await new Promise((resolve) => setTimeout(resolve, 900))
    expect(screen.queryByText(NOTICE)).toBeNull()
    expect(screen.queryByText(ERROR_TEXT)).toBeNull()
  })
})
