/**
 * MpDynamicQrBlock: error state with and without `offlineNotice` (offline stage 4, UI fix)
 *
 * The REAL block and the real global Text / Button; only the three marketplace actions are stubs.
 * - the generation fails and there is an `offlineNotice`: the full notice (informative, role status) replaces the red
 *   "No se pudo generar el QR", and "Actualizar QR" stays;
 * - the generation fails without `offlineNotice`: the red generic error, no status notice (as before);
 * - "Actualizar QR" asks for a new QR.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

import { render } from '@/__tests__/helpers/render-with-intl'
import messages from '@/messages/es.json'

setDefaultTimeout(15000)

const generatePosMpQrAction = mock(async (_storeId: string, _amount: number) => ({ hasError: true, payload: null }) as unknown)
mock.module('@/features/marketplace/actions/generate-pos-mp-qr.action', () => ({ generatePosMpQrAction }))
mock.module('@/features/marketplace/actions/check-pos-mp-payment.action', () => ({
  checkPosMpPaymentAction: mock(async () => ({ hasError: true, payload: null })),
}))
mock.module('@/features/marketplace/actions/expire-pos-mp-qr.action', () => ({
  expirePosMpQrAction: mock(async () => ({ hasError: false, payload: null })),
}))

const { MpDynamicQrBlock } = await import('@/features/marketplace/components/mp-dynamic-qr-block')

const ERROR_TEXT = messages.store.sales.pos.payment.mpQr.error
const REFRESH_TEXT = messages.store.sales.pos.payment.mpQr.refresh
const NOTICE = messages.offline.pos.mpNeedsConnection

beforeEach(() => {
  generatePosMpQrAction.mockClear()
  generatePosMpQrAction.mockImplementation(async () => ({ hasError: true, payload: null }))
})
afterEach(cleanup)

describe('MpDynamicQrBlock error state', () => {
  it('with offlineNotice: the full notice (role status) and the refresh button, no red generic error', async () => {
    const view = render(<MpDynamicQrBlock storeId="store-1" amount={1000} offlineNotice={NOTICE} />)

    const notice = await view.findByRole('status')
    expect(notice.textContent).toBe(NOTICE)
    expect(view.queryByText(ERROR_TEXT)).toBeNull()
    expect(view.getByRole('button', { name: REFRESH_TEXT })).toBeTruthy()
  })

  it('without offlineNotice: the red "No se pudo generar el QR", no status notice, refresh button present', async () => {
    const view = render(<MpDynamicQrBlock storeId="store-1" amount={1000} />)

    const error = await view.findByText(ERROR_TEXT)
    expect(error.className).toContain('destructive')
    expect(view.queryByRole('status')).toBeNull()
    expect(view.getByRole('button', { name: REFRESH_TEXT })).toBeTruthy()
  })

  it('an empty offlineNotice behaves as no notice', async () => {
    const view = render(<MpDynamicQrBlock storeId="store-1" amount={1000} offlineNotice="" />)

    expect(await view.findByText(ERROR_TEXT)).toBeTruthy()
    expect(view.queryByRole('status')).toBeNull()
  })

  it('the notice does not change the amount flow: an amount of 0 generates nothing and shows nothing', async () => {
    const view = render(<MpDynamicQrBlock storeId="store-1" amount={0} offlineNotice={NOTICE} />)

    await new Promise((resolve) => setTimeout(resolve, 900))
    expect(generatePosMpQrAction).not.toHaveBeenCalled()
    expect(view.container.textContent).toBe('')
  })

  it('"Actualizar QR" asks for a new QR even with the notice', async () => {
    const view = render(<MpDynamicQrBlock storeId="store-1" amount={1000} offlineNotice={NOTICE} />)
    await view.findByRole('status')
    expect(generatePosMpQrAction).toHaveBeenCalledTimes(1)

    fireEvent.click(view.getByRole('button', { name: REFRESH_TEXT }))

    await waitFor(() => expect(generatePosMpQrAction).toHaveBeenCalledTimes(2))
  })
})
