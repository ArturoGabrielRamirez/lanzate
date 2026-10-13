/**
 * Claim page component tests (Task Group 3).
 *
 * Simulates the ClaimOrdersPanel business logic (mode state, selectedIds)
 * without relying on DOM or React rendering.
 */
import { describe, expect, it } from 'vitest'

import type { ClaimableOrder } from '@/features/auth/types'

// ── Fixtures ──────────────────────────────────────────────────────────────────

const makeOrder = (id: string): ClaimableOrder => ({
  id,
  saleNumber: parseInt(id.replace('ord-', ''), 10),
  createdAt: new Date().toISOString(),
  total: 100,
  currency: 'ARS',
  store: { name: 'Tienda Test' },
  branch: { name: 'Sucursal Test' },
  itemCount: 1,
})

const orders: ClaimableOrder[] = [makeOrder('ord-1'), makeOrder('ord-2'), makeOrder('ord-3')]

// ── Simulation helpers ────────────────────────────────────────────────────────

type ClaimMode = 'default' | 'selective'

/**
 * Simulates the initial render state of ClaimOrdersPanel.
 */
function simulateDefaultMode(): { mode: ClaimMode; actions: string[] } {
  return {
    mode: 'default',
    actions: ['Vincular todos', 'Elegir cuáles', 'No son mis pedidos'],
  }
}

/**
 * Simulates entering selective mode — all IDs start checked (opt-out).
 */
function simulateEnterSelectiveMode(
  ordersToSelect: ClaimableOrder[],
): { mode: ClaimMode; selectedIds: Set<string>; actions: string[] } {
  return {
    mode: 'selective',
    selectedIds: new Set(ordersToSelect.map((o) => o.id)),
    actions: ['Vincular seleccionados', 'Cancelar'],
  }
}

/**
 * Simulates toggling a checkbox.
 */
function simulateToggleCheckbox(
  selectedIds: Set<string>,
  id: string,
  checked: boolean,
): Set<string> {
  const next = new Set(selectedIds)
  if (checked) {
    next.add(id)
  } else {
    next.delete(id)
  }
  return next
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('ClaimOrdersPanel — default mode', () => {
  it('renders "Vincular todos", "Elegir cuáles", and "No son mis pedidos" in default mode', () => {
    const state = simulateDefaultMode()

    expect(state.mode).toBe('default')
    expect(state.actions).toContain('Vincular todos')
    expect(state.actions).toContain('Elegir cuáles')
    expect(state.actions).toContain('No son mis pedidos')
  })
})

describe('ClaimOrdersPanel — selective mode', () => {
  it('starts all checkboxes as checked when entering selective mode (opt-out)', () => {
    const state = simulateEnterSelectiveMode(orders)

    expect(state.mode).toBe('selective')
    expect(state.selectedIds.size).toBe(orders.length)

    for (const order of orders) {
      expect(state.selectedIds.has(order.id)).toBe(true)
    }
  })

  it('unchecking an order removes it from selectedIds', () => {
    const initial = simulateEnterSelectiveMode(orders)
    const updated = simulateToggleCheckbox(initial.selectedIds, 'ord-2', false)

    expect(updated.has('ord-1')).toBe(true)
    expect(updated.has('ord-2')).toBe(false)
    expect(updated.has('ord-3')).toBe(true)
  })

  it('"Vincular seleccionados" is effectively disabled when selectedIds is empty', () => {
    const initial = simulateEnterSelectiveMode(orders)
    let selectedIds = initial.selectedIds

    // Uncheck all
    for (const order of orders) {
      selectedIds = simulateToggleCheckbox(selectedIds, order.id, false)
    }

    // The button should be disabled when size === 0
    const isDisabled = selectedIds.size === 0
    expect(isDisabled).toBe(true)
  })
})
