/**
 * WithdrawalRequestForm (global Form): it validates before sending, and a
 * successful request swaps the form for the code. The action is mocked.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

const actionCalls: Array<Record<string, unknown>> = []
const state = { response: null as unknown }

mock.module('@/features/withdrawal-requests/actions/create-withdrawal-request.action', () => ({
  createWithdrawalRequestAction: async (input: Record<string, unknown>) => {
    actionCalls.push(input)
    return state.response
  },
}))

import { cleanup, fireEvent, render, waitFor } from '@/__tests__/helpers/render-with-intl'
import { WithdrawalRequestForm } from '@/features/storefront/components/withdrawal-request-form'

const success = {
  hasError: false,
  message: 'success.withdrawal.created',
  payload: { code: 'ARR-ABCDEFGH', isLate: false, emailSent: true, storeName: 'Mi Tienda', customerEmail: 'ana@mail.com' },
}

function setup() {
  return render(<WithdrawalRequestForm subdomain="mitienda" storeName="Mi Tienda" initialOrderReference="0042" />)
}

function fill(getByLabelText: (text: RegExp) => HTMLElement, email = 'ana@mail.com') {
  fireEvent.change(getByLabelText(/Nombre y apellido/), { target: { value: 'Ana Pérez' } })
  fireEvent.change(getByLabelText(/^Email/), { target: { value: email } })
}

beforeEach(() => {
  actionCalls.length = 0
  state.response = success
})
afterEach(cleanup)

describe('WithdrawalRequestForm', () => {
  it('prefills the order number', () => {
    const { getByLabelText } = setup()
    expect((getByLabelText(/Número de pedido/) as HTMLInputElement).value).toBe('0042')
  })

  it('does not send an empty form', async () => {
    const { getByRole } = setup()
    fireEvent.click(getByRole('button', { name: 'Enviar solicitud' }))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(actionCalls).toHaveLength(0)
  })

  it('does not send an invalid email', async () => {
    const { getByRole, getByLabelText } = setup()
    fill(getByLabelText, 'no-es-un-mail')
    fireEvent.click(getByRole('button', { name: 'Enviar solicitud' }))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(actionCalls).toHaveLength(0)
  })

  it('shows the code after sending and passes the subdomain to the action', async () => {
    const { getByRole, getByLabelText, findByText } = setup()
    fill(getByLabelText)
    fireEvent.click(getByRole('button', { name: 'Enviar solicitud' }))

    expect(await findByText('ARR-ABCDEFGH')).toBeTruthy()
    expect(actionCalls[0]).toMatchObject({ subdomain: 'mitienda', customerEmail: 'ana@mail.com', orderReference: '0042' })
  })

  it('keeps the form when the action fails', async () => {
    state.response = { hasError: true, message: 'errors.withdrawal.tooManyFromIp', payload: null }
    const { getByRole, getByLabelText, queryByText } = setup()
    fill(getByLabelText)
    fireEvent.click(getByRole('button', { name: 'Enviar solicitud' }))

    await waitFor(() => expect(actionCalls).toHaveLength(1))
    expect(queryByText('ARR-ABCDEFGH')).toBeNull()
    // While the request is in flight the button reads "Cargando..."; once it fails it is the send button again
    await waitFor(() => expect(getByRole('button', { name: 'Enviar solicitud' })).toBeTruthy())
  })
})
