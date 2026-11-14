/**
 * Closing ticket rendering (cash registers stage 12, requirements S12, spec §6.3)
 *
 * - CashShiftReceipt, counted close: store, branch and register; cashier;
 *   opening and closing time (Argentine); opening cash; per method collected,
 *   refunded, expected and declared (the verified MP marked, "—" when not
 *   declared); cash refunds; movements by type and category; expected,
 *   counted, difference and reason; withdrawal and what was left; pending
 *   supplier payments. "Cerró" only when someone else closed it.
 * - CashShiftReceipt, automatic close: "Sin conteo", the closeKind text, no
 *   "Cerró" row, and the empty states.
 * - CloseStepDone: "Imprimir ticket" only with `receiptHref`, opening it in a
 *   new tab.
 * - PrintPageShell: "Comprobante #N" with `orderNumber` (order receipts, as
 *   before); the `title` when given.
 */

import { cleanup, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { render } from '@/__tests__/helpers/render-with-intl'
import { CloseStepDone } from '@/features/cash-registers/components/pos/close-step-done'
import { CashShiftReceipt } from '@/features/cash-registers/components/print/cash-shift-receipt'
import type { CashShiftReceipt as CashShiftReceiptData, CloseCashShiftResult } from '@/features/cash-registers/types/cash-registers.types'
import { formatCurrency } from '@/features/global/utils/format-currency'
import { PrintPageShell } from '@/features/sales/components/print/print-page-shell'

const STORE = { name: 'Lo de Mauri', logoUrl: null }

function receipt(overrides: Partial<CashShiftReceiptData> = {}): CashShiftReceiptData {
  return {
    shiftId: 'shift-1',
    openedByUserId: 'cashier',
    closedByUserId: 'supervisor',
    registerName: 'Caja 2',
    branchName: 'Centro',
    cashierName: 'Ana',
    closedByName: 'Bruno',
    // 09:12 and 18:40 Argentine time
    openedAt: new Date('2026-11-13T12:12:00Z'),
    closedAt: new Date('2026-11-13T21:40:00Z'),
    closeKind: 'COUNTED',
    openingCountedCash: 5000,
    methods: [
      { method: 'CASH', customKey: null, methodLabel: null, mpVerified: false, collected: 12000, refunded: 700, expected: 15300, declared: 15100 },
      { method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: true, collected: 8000, refunded: 0, expected: 8000, declared: null },
      { method: 'CARD', customKey: null, methodLabel: null, mpVerified: false, collected: 4300, refunded: 0, expected: 4300, declared: 4300 },
    ],
    cashRefunded: 700,
    movements: [
      { type: 'INCOME', category: 'CHANGE_FUND', count: 1, total: 1000 },
      { type: 'EXPENSE', category: 'SUPPLIER_PAYMENT', count: 2, total: 2000 },
    ],
    closingExpectedCash: 15300,
    closingCountedCash: 15100,
    closingDifference: -200,
    closingDifferenceReason: 'Faltó cambio',
    closingWithdrawal: 10000,
    leftInRegister: 5100,
    pendingSupplierPayments: [{ id: 'sp-1', supplierName: 'Arcor', assignedAmount: 90000 }],
    ...overrides,
  }
}

function rowValue(container: HTMLElement, label: string): string | null {
  // TotalRow: a label and its value side by side
  const labelEl = [...container.querySelectorAll('span, p, div')].find((el) => el.textContent?.trim() === label && el.children.length === 0)
  return labelEl?.nextElementSibling?.textContent?.trim() ?? null
}

afterEach(cleanup)

describe('CashShiftReceipt — counted close', () => {
  it('prints the header: store, branch and register, and the title', () => {
    const { container } = render(<CashShiftReceipt receipt={receipt()} store={STORE} />)
    const text = container.textContent ?? ''

    expect(text).toContain('Lo de Mauri')
    expect(text).toContain('Centro · Caja 2')
    expect(text).toContain('Cierre de caja')
  })

  it('prints cashier, opening and closing time (Argentine, with year) and the opening cash', () => {
    const { container } = render(<CashShiftReceipt receipt={receipt()} store={STORE} />)

    expect(rowValue(container, 'Cajero')).toBe('Ana')
    expect(rowValue(container, 'Apertura')).toBe('13/11/2026, 09:12')
    expect(rowValue(container, 'Cierre')).toBe('13/11/2026, 18:40')
    expect(rowValue(container, 'Efectivo inicial')).toBe(formatCurrency(5000))
  })

  it('"Cerró" appears only when someone else closed it', () => {
    const other = render(<CashShiftReceipt receipt={receipt()} store={STORE} />)
    expect(rowValue(other.container, 'Cerró')).toBe('Bruno')
    cleanup()

    const self = render(<CashShiftReceipt receipt={receipt({ closedByUserId: 'cashier', closedByName: 'Ana' })} store={STORE} />)
    expect(self.container.textContent).not.toContain('Cerró')
  })

  it('per method: collected, refunded, expected and declared; the verified MP marked and without a declared amount', () => {
    const { container } = render(<CashShiftReceipt receipt={receipt()} store={STORE} />)
    const rows = [...container.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll('td')].map((td) => td.textContent?.trim()),
    )

    expect(rows).toEqual([
      ['Efectivo', formatCurrency(12000), formatCurrency(700), formatCurrency(15300), formatCurrency(15100)],
      ['MercadoPago (verificado por MP)', formatCurrency(8000), formatCurrency(0), formatCurrency(8000), '—'],
      ['Tarjeta', formatCurrency(4300), formatCurrency(0), formatCurrency(4300), formatCurrency(4300)],
    ])
    expect(rows[2][0]).not.toContain('verificado por MP')
  })

  it('prints the cash refunds', () => {
    const { container } = render(<CashShiftReceipt receipt={receipt()} store={STORE} />)
    expect(rowValue(container, 'Reembolsos en efectivo')).toBe(formatCurrency(700))
  })

  it('groups movements by type and category, expenses negative', () => {
    const { container } = render(<CashShiftReceipt receipt={receipt()} store={STORE} />)

    expect(rowValue(container, 'Ingreso · Ingreso de cambio (1 movimiento)')).toBe(formatCurrency(1000))
    expect(rowValue(container, 'Egreso · Pago a proveedor (2 movimientos)')).toBe(formatCurrency(-2000))
  })

  it('prints expected, counted, difference, reason, withdrawal and what was left', () => {
    const { container } = render(<CashShiftReceipt receipt={receipt()} store={STORE} />)
    const text = container.textContent ?? ''

    expect(rowValue(container, 'Esperado')).toBe(formatCurrency(15300))
    expect(rowValue(container, 'Contado')).toBe(formatCurrency(15100))
    expect(rowValue(container, 'Diferencia')).toBe(formatCurrency(-200))
    expect(text).toContain('Motivo: Faltó cambio')
    expect(rowValue(container, 'Retiro')).toBe(formatCurrency(10000))
    expect(rowValue(container, 'Quedó en la caja')).toBe(formatCurrency(5100))
  })

  it('a positive difference carries the plus sign', () => {
    const { container } = render(
      <CashShiftReceipt receipt={receipt({ closingCountedCash: 15500, closingDifference: 200 })} store={STORE} />,
    )
    expect(rowValue(container, 'Diferencia')).toBe(`+${formatCurrency(200)}`)
  })

  it('lists the register\'s pending supplier payments', () => {
    const { container } = render(<CashShiftReceipt receipt={receipt()} store={STORE} />)

    expect(container.textContent).toContain('Pagos pendientes a proveedor')
    expect(rowValue(container, 'Arcor')).toBe(formatCurrency(90000))
  })

  it('a custom method prints its own label', () => {
    const { container } = render(
      <CashShiftReceipt
        receipt={receipt({
          methods: [{ method: 'OTHER', customKey: 'vale', methodLabel: 'Vale de la casa', mpVerified: false, collected: 100, refunded: 0, expected: 100, declared: null }],
        })}
        store={STORE}
      />,
    )
    expect(container.querySelector('tbody td')?.textContent).toBe('Vale de la casa')
  })
})

describe('CashShiftReceipt — automatic close', () => {
  const auto = receipt({
    closedByUserId: null,
    closedByName: null,
    closeKind: 'AUTO_PERMISSION_REMOVED',
    closingCountedCash: null,
    closingDifference: null,
    closingDifferenceReason: null,
    closingWithdrawal: null,
    leftInRegister: 15300,
    methods: [],
    cashRefunded: 0,
    movements: [],
    pendingSupplierPayments: [],
  })

  it('"Sin conteo", the closeKind text, and no difference or "Cerró"', () => {
    const { container } = render(<CashShiftReceipt receipt={auto} store={STORE} />)
    const text = container.textContent ?? ''

    expect(rowValue(container, 'Contado')).toBe('Sin conteo')
    expect(text).toContain('Cerrado sin conteo: se le quitó el permiso "Operar caja".')
    expect(text).not.toContain('Diferencia')
    expect(text).not.toContain('Cerró')
    expect(rowValue(container, 'Esperado')).toBe(formatCurrency(15300))
    expect(rowValue(container, 'Retiro')).toBe(formatCurrency(0))
    expect(rowValue(container, 'Quedó en la caja')).toBe(formatCurrency(15300))
  })

  it('each automatic kind has its text', () => {
    const removed = render(<CashShiftReceipt receipt={{ ...auto, closeKind: 'AUTO_EMPLOYEE_DEACTIVATED' }} store={STORE} />)
    expect(removed.container.textContent).toContain('Cerrado sin conteo: la persona dejó de ser empleada de la tienda.')
    cleanup()

    const store = render(<CashShiftReceipt receipt={{ ...auto, closeKind: 'AUTO_STORE_CLOSED' }} store={STORE} />)
    expect(store.container.textContent).toContain('Cerrado sin conteo: la tienda se cerró.')
  })

  it('the empty states: no collections, no movements, no pending payments', () => {
    const { container } = render(<CashShiftReceipt receipt={auto} store={STORE} />)
    const text = container.textContent ?? ''

    expect(text).toContain('No hubo cobros en este turno.')
    expect(text).toContain('No hubo movimientos en este turno.')
    expect(text).toContain('No hay pagos pendientes a proveedor en esta caja.')
  })

  it('a counted close shows no closeKind text', () => {
    const { container } = render(<CashShiftReceipt receipt={receipt()} store={STORE} />)
    expect(container.textContent).not.toContain('Cerrado sin conteo')
  })
})

describe('CloseStepDone — "Imprimir ticket"', () => {
  const RESULT: CloseCashShiftResult = {
    shiftId: 'shift-1',
    closingExpectedCash: 1000,
    closingCountedCash: 1000,
    closingDifference: 0,
    closingWithdrawal: 400,
    leftInRegister: 600,
  }
  const originalOpen = window.open
  const openCalls: unknown[][] = []

  beforeEach(() => {
    openCalls.length = 0
    window.open = ((...args: unknown[]) => { openCalls.push(args); return null }) as typeof window.open
  })
  afterEach(() => { window.open = originalOpen })

  it('with receiptHref shows the button and opens the ticket in a new tab', () => {
    const href = '/es/stores/lo-de-mauri/cash-shifts/shift-1/print'
    const { getByRole } = render(<CloseStepDone result={RESULT} registerName="Caja 2" receiptHref={href} />)

    fireEvent.click(getByRole('button', { name: /Imprimir ticket/ }))

    expect(openCalls).toHaveLength(1)
    expect(openCalls[0][0]).toBe(href)
    expect(openCalls[0][1]).toBe('_blank')
  })

  it('without receiptHref (or null) there is no button', () => {
    const without = render(<CloseStepDone result={RESULT} registerName="Caja 2" />)
    expect(without.container.textContent).not.toContain('Imprimir ticket')
    expect(without.container.textContent).toContain('Turno cerrado en Caja 2')
    cleanup()

    const nullHref = render(<CloseStepDone result={RESULT} registerName="Caja 2" receiptHref={null} />)
    expect(nullHref.container.textContent).not.toContain('Imprimir ticket')
  })
})

describe('PrintPageShell', () => {
  const originalPrint = window.print
  const print = mock(() => {})

  beforeEach(() => {
    print.mockClear()
    window.print = print
  })
  afterEach(() => { window.print = originalPrint })

  it('with orderNumber the toolbar reads "Comprobante #N" (order receipts, as before)', () => {
    const { container } = render(<PrintPageShell orderNumber={42}><p>contenido</p></PrintPageShell>)

    expect(container.textContent).toContain('Comprobante #42')
    expect(container.textContent).toContain('contenido')
  })

  it('with title the toolbar reads the title', () => {
    const { container } = render(<PrintPageShell title="Cierre de caja · Caja 2"><p>ticket</p></PrintPageShell>)

    expect(container.textContent).toContain('Cierre de caja · Caja 2')
    expect(container.textContent).not.toContain('Comprobante #')
  })

  it('opens the print dialog on its own after rendering', async () => {
    render(<PrintPageShell title="Cierre"><p>ticket</p></PrintPageShell>)

    await new Promise((r) => setTimeout(r, 500))
    expect(print).toHaveBeenCalledTimes(1)
  })
})
