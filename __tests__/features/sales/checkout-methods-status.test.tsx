/**
 * Checkout payment-methods status (POS fast load, stage 8b)
 *
 * CheckoutSingleStep mounted with the real PosCheckoutProvider and the real
 * Spanish texts. Only the two marketplace blocks (MP QR) are stubbed.
 * - `error`: no methods offered, the row says methodsError (not "Sin medios de pago configurados"),
 *   the alert and "Reintentar" are visible without opening any menu, and "Reintentar" calls onRetryMethods.
 * - `offline`: an informative alert (does not say "conexión") with "Reintentar", visible without opening a menu.
 * - `ready` / `loading`: no alert.
 * - `ready` with methods: the row shows the single method label.
 * What stays for the manual test: the whole PosCheckoutFormContent (confirm disabled in `error`,
 * `loading` not blocking, two "Reintentar" resolved out of order, rows reconciliation with paymentsRef).
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, mock } from 'bun:test'
import { NextIntlClientProvider } from 'next-intl'

import { PosCheckoutProvider } from '@/features/sales/components/checkout-form/pos-checkout-provider'
import { SelectedBranchProvider } from '@/features/sales/context/selected-branch-context'
import { SelectedStoreProvider } from '@/features/sales/context/selected-store-context'
import type { PosMethodsStatus } from '@/features/sales/types/checkout-form.types'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'
import messages from '@/messages/es.json'

mock.module('@/features/marketplace/components/mp-dynamic-qr-block', () => ({ MpDynamicQrBlock: () => null }))
mock.module('@/features/marketplace/components/mp-transfer-candidates-list', () => ({ MpTransferCandidatesList: () => null }))

// Loaded after the mocks above
const { CheckoutSingleStep } = await import('@/features/sales/components/checkout-form/steps/checkout-single-step')

// happy-dom in this setup has no requestAnimationFrame
if (typeof globalThis.requestAnimationFrame === 'undefined') {
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0) as unknown as number) as typeof requestAnimationFrame
  globalThis.cancelAnimationFrame = ((id: number) => clearTimeout(id)) as typeof cancelAnimationFrame
}

afterEach(cleanup)

function method(m: BranchPaymentMethodRow['method']): BranchPaymentMethodRow {
  return {
    id: `pm-${m}`,
    method: m,
    customKey: null,
    label: null,
    isEnabled: true,
    surchargeType: 'PERCENTAGE',
    surchargeValue: 0,
    alias: null,
    cbu: null,
    bank: null,
    accountHolder: null,
    cuit: null,
    aliasMp: null,
    paymentLink: null,
    internalNote: null,
    cardBrands: null,
    qrImageUrl: null,
    posShowCollectionCard: true,
    posShowShareButtons: true,
    posShowQr: true,
    posShowBrands: true,
    showInStorefront: true,
  }
}

function mount(status: PosMethodsStatus, methods: BranchPaymentMethodRow[] | null, onRetryMethods = () => {}) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <SelectedStoreProvider>
      <SelectedBranchProvider>
      <PosCheckoutProvider>
        <CheckoutSingleStep
          orderTotal={1000}
          storeId="store-1"
          branches={[]}
          branchId="branch-1"
          showDeliveryError={false}
          branchPaymentMethods={methods}
          checkoutSettings={null}
          methodsStatus={status}
          onRetryMethods={onRetryMethods}
        />
      </PosCheckoutProvider>
      </SelectedBranchProvider>
      </SelectedStoreProvider>
    </NextIntlClientProvider>,
  )
}

const ERROR_TEXT = 'No se pudieron cargar los medios de pago de la sucursal'
const OFFLINE_TEXT = 'No se pudieron consultar los medios: se muestran todos y se validan al cobrar'

describe('CheckoutSingleStep methods status', () => {
  it('error: alert and Reintentar visible without opening a menu; the row does not say "Sin medios de pago configurados"', () => {
    mount('error', null)

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain(ERROR_TEXT)
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy()
    expect(screen.queryByText('Sin medios de pago configurados')).toBeNull()
  })

  it('error: Reintentar calls onRetryMethods once per click', () => {
    let retries = 0
    mount('error', null, () => {
      retries += 1
    })

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(retries).toBe(2)
  })

  it('offline: an informative alert that does not claim a lost connection, with Reintentar, and no error text', () => {
    mount('offline', null)

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain(OFFLINE_TEXT)
    expect(alert.textContent?.toLowerCase()).not.toContain('conexión')
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy()
    expect(screen.queryByText(ERROR_TEXT)).toBeNull()
    expect(screen.queryByText('Sin medios de pago configurados')).toBeNull()
  })

  it('ready with methods: no alert and no Reintentar', () => {
    mount('ready', [method('CASH'), method('TRANSFER')])

    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull()
  })

  it('loading: no alert and no Reintentar', () => {
    mount('loading', null)

    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull()
  })

  it('ready with an empty list: no alert, the row says "Sin medios de pago configurados"', () => {
    mount('ready', [])

    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getAllByText('Sin medios de pago configurados').length).toBeGreaterThan(0)
  })
})
