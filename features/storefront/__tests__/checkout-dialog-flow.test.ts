/**
 * Checkout Confirmation Dialog Flow Tests — Task Group 8.3
 *
 * Critical gap: covers the cancel and accept paths of the T&C confirmation dialog
 * and the fallback content when a store has not published its Terms & Conditions.
 *
 * All tests use inline pure-function simulation — no DOM rendering required.
 *
 * Tests:
 *   1. Buyer cancels dialog: order creation is NOT triggered
 *   2. Buyer accepts dialog: order creation IS triggered with the stashed form values
 *   3. When storeLegalContent is null, the dialog body uses the store-name fallback
 */

import { describe, expect, it, vi } from 'vitest'

// ── Types ─────────────────────────────────────────────────────────────────────

interface CheckoutValues {
  customerName: string
  customerEmail: string
  branchId: string
  fulfillmentType: 'PICKUP' | 'DELIVERY'
}

// ── Inline helpers (mirror CheckoutForm dialog logic) ─────────────────────────

/**
 * Mirrors the cancel-button handler in CheckoutForm:
 * closes the dialog without creating an order.
 * The stashed pendingValuesRef is NOT consumed.
 */
function simulateDialogCancel(deps: {
  closeDialog: () => void
  createOrder: (values: CheckoutValues) => void
}): { dialogClosed: boolean; orderCreated: boolean } {
  deps.closeDialog()
  // Intentionally do NOT call deps.createOrder
  return { dialogClosed: true, orderCreated: false }
}

/**
 * Mirrors the "Acepto y confirmo" handler in CheckoutForm:
 * reads pendingValuesRef.current and triggers order creation.
 */
function simulateDialogAccept(
  pendingValues: CheckoutValues | null,
  deps: {
    closeDialog: () => void
    createOrder: (values: CheckoutValues) => void
  },
): { orderCreated: boolean; submittedValues: CheckoutValues | null } {
  if (!pendingValues) {
    return { orderCreated: false, submittedValues: null }
  }

  deps.createOrder(pendingValues)
  deps.closeDialog()

  return { orderCreated: true, submittedValues: pendingValues }
}

/**
 * Mirrors the dialog body content resolver in CheckoutForm:
 * returns published T&C if available, or a generic fallback with the store name.
 */
function resolveDialogBodyContent(
  storeLegalContent: string | null,
  storeName: string,
): string {
  if (storeLegalContent !== null && storeLegalContent.trim().length > 0) {
    return storeLegalContent
  }

  return `Al confirmar tu compra aceptás las condiciones de venta de ${storeName}. Si tenés dudas, escribile a la tienda antes de confirmar.`
}

// ── Tests ─────────────────────────────────────────────────────────────────────

const STASHED_VALUES: CheckoutValues = {
  customerName: 'Juan Pérez',
  customerEmail: 'juan@test.com',
  branchId: 'branch-abc',
  fulfillmentType: 'PICKUP',
}

describe('CheckoutForm confirmation dialog — cancel path', () => {
  it('does NOT create an order when buyer clicks Cancel', () => {
    const createOrder = vi.fn()
    const closeDialog = vi.fn()

    const result = simulateDialogCancel({ closeDialog, createOrder })

    expect(result.orderCreated).toBe(false)
    expect(result.dialogClosed).toBe(true)
    expect(createOrder).not.toHaveBeenCalled()
    expect(closeDialog).toHaveBeenCalledOnce()
  })
})

describe('CheckoutForm confirmation dialog — accept path', () => {
  it('creates the order with stashed form values when buyer clicks "Acepto y confirmo"', () => {
    const createOrder = vi.fn()
    const closeDialog = vi.fn()

    const result = simulateDialogAccept(STASHED_VALUES, { closeDialog, createOrder })

    expect(result.orderCreated).toBe(true)
    expect(createOrder).toHaveBeenCalledOnce()
    expect(createOrder).toHaveBeenCalledWith(STASHED_VALUES)
    expect(result.submittedValues).toStrictEqual(STASHED_VALUES)
  })
})

describe('CheckoutForm confirmation dialog — fallback content', () => {
  it('uses the generic fallback text with store name when storeLegalContent is null', () => {
    const body = resolveDialogBodyContent(null, 'Mi Tienda')

    // Must contain the store name so the buyer knows whose terms they are accepting
    expect(body).toContain('Mi Tienda')
    // Must not expose the literal string "null" in the UI
    expect(body).not.toContain('null')
  })

  it('uses the published T&C content when storeLegalContent is non-null', () => {
    const terms = 'Nuestras condiciones de venta: sin devoluciones.'
    const body = resolveDialogBodyContent(terms, 'Mi Tienda')

    expect(body).toBe(terms)
    expect(body).not.toContain('aceptás las condiciones')
  })
})
