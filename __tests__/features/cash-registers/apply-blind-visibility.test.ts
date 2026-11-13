/**
 * applyBlindVisibility — spec §4.4 (S1, S2, Q1)
 *
 * A cashier under a blind close never sees the running sums (expected,
 * collected by method, movements total) of an OPEN shift — not even their
 * own. The owner and any supervisor always see everything, including in
 * their OWN shift (Q1): the decision is `viewerIsOwnerOrSupervisor`, never
 * whose shift it is.
 */

import { describe, expect, it } from 'bun:test';

import type { CashShiftSummary } from '@/features/cash-registers/types/cash-registers.types';
import { applyBlindVisibility } from '@/features/cash-registers/utils/apply-blind-visibility';

function summary(): CashShiftSummary {
  return {
    shiftId: 'shift-1',
    register: { id: 'register-1', name: 'Caja principal' },
    branch: { id: 'branch-1', name: 'Sucursal Centro' },
    openedAt: new Date('2026-11-11T10:00:00Z'),
    salesCount: 3,
    movements: [
      {
        id: 'movement-1',
        type: 'EXPENSE',
        category: 'STORE_EXPENSE',
        amount: 500,
        reason: 'Compra de bolsas',
        createdAt: new Date('2026-11-11T11:00:00Z'),
        createdByUserId: 'user-1',
        voidedAt: null,
      },
    ],
    pendingSupplierPayments: [],
    expected: { cash: 1500, otherMethods: [] },
    collectedByMethod: [{ method: 'CASH', customKey: null, methodLabel: null, mpVerified: false, collected: 1500, refunded: 0 }],
    movementsTotal: { income: 0, expense: 500 },
  };
}

describe('applyBlindVisibility — blindClose off', () => {
  it('returns every sum, whoever looks', () => {
    const visible = applyBlindVisibility(summary(), { blindClose: false, viewerIsOwnerOrSupervisor: false });

    expect(visible).toEqual(summary());
  });
});

describe('applyBlindVisibility — blindClose on, owner or supervisor (Q1: also in their OWN shift)', () => {
  it('returns every sum for the owner', () => {
    const visible = applyBlindVisibility(summary(), { blindClose: true, viewerIsOwnerOrSupervisor: true });

    expect(visible).toEqual(summary());
  });

  it('returns every sum for a supervisor, even looking at their own open shift', () => {
    const visible = applyBlindVisibility(summary(), { blindClose: true, viewerIsOwnerOrSupervisor: true });

    expect(visible.expected).toEqual({ cash: 1500, otherMethods: [] });
    expect(visible.collectedByMethod).toHaveLength(1);
    expect(visible.movementsTotal).toEqual({ income: 0, expense: 500 });
  });
});

describe('applyBlindVisibility — blindClose on, a cashier (not owner, not supervisor)', () => {
  it('strips expected, collectedByMethod and movementsTotal, but keeps the sale count and every movement with its own amount', () => {
    const visible = applyBlindVisibility(summary(), { blindClose: true, viewerIsOwnerOrSupervisor: false });

    expect(visible.expected).toBeUndefined();
    expect(visible.collectedByMethod).toBeUndefined();
    expect(visible.movementsTotal).toBeUndefined();
    expect('expected' in visible).toBe(false);
    expect('collectedByMethod' in visible).toBe(false);
    expect('movementsTotal' in visible).toBe(false);

    expect(visible.salesCount).toBe(3);
    expect(visible.movements).toEqual(summary().movements);
    expect(visible.shiftId).toBe('shift-1');
    expect(visible.register).toEqual({ id: 'register-1', name: 'Caja principal' });
    expect(visible.branch).toEqual({ id: 'branch-1', name: 'Sucursal Centro' });
  });
});

describe('applyBlindVisibility — paidMethods (stage 10, Horacio\'s decision (b))', () => {
  function withMethods(): CashShiftSummary {
    return {
      ...summary(),
      expected: {
        cash: 1500,
        otherMethods: [
          { method: 'CARD', customKey: null, methodLabel: null, mpVerified: false, expected: 800 },
          { method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: true, expected: 300 },
          { method: 'OTHER', customKey: 'qr-banco', methodLabel: 'QR Banco', mpVerified: false, expected: 120 },
        ],
      },
      collectedByMethod: [
        { method: 'CARD', customKey: null, methodLabel: null, mpVerified: false, collected: 800, refunded: 0 },
      ],
    };
  }

  it('a blind cashier gets each non-cash method with exactly method, customKey, label and mpVerified — no amount at all', () => {
    const visible = applyBlindVisibility(withMethods(), { blindClose: true, viewerIsOwnerOrSupervisor: false });

    expect(visible.paidMethods).toEqual([
      { method: 'CARD', customKey: null, methodLabel: null, mpVerified: false },
      { method: 'MERCADOPAGO', customKey: null, methodLabel: null, mpVerified: true },
      { method: 'OTHER', customKey: 'qr-banco', methodLabel: 'QR Banco', mpVerified: false },
    ]);
    for (const line of visible.paidMethods ?? []) {
      expect(Object.keys(line).sort()).toEqual(['customKey', 'method', 'methodLabel', 'mpVerified']);
      expect('expected' in line).toBe(false);
      expect('collected' in line).toBe(false);
      expect('refunded' in line).toBe(false);
    }
    // No amount of the methods anywhere in what is sent
    expect(JSON.stringify(visible)).not.toContain('800');
    expect(JSON.stringify(visible)).not.toContain('"expected"');
  });

  it('a blind cashier with only cash collected gets an empty list', () => {
    const visible = applyBlindVisibility(summary(), { blindClose: true, viewerIsOwnerOrSupervisor: false });

    expect(visible.paidMethods).toEqual([]);
  });

  it('without a blind close, or for whoever supervises, there is no paidMethods and everything arrives', () => {
    for (const options of [
      { blindClose: false, viewerIsOwnerOrSupervisor: false },
      { blindClose: true, viewerIsOwnerOrSupervisor: true },
    ]) {
      const visible = applyBlindVisibility(withMethods(), options);
      expect('paidMethods' in visible).toBe(false);
      expect(visible.expected?.otherMethods).toHaveLength(3);
      expect(visible.collectedByMethod).toHaveLength(1);
    }
  });
});
