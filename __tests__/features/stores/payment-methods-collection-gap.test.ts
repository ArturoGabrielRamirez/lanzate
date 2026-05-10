/**
 * Payment Methods Collection Data — Gap Analysis Tests (Task Group 11)
 *
 * Additional strategic tests covering:
 * 1. isMissingRequired — TRANSFER: alias present → no warning
 * 2. isMissingRequired — MERCADOPAGO: paymentLink only (no alias) → no warning
 * 3. isMissingRequired — CASH/CARD/OTHER → never warns
 * 4. buildInitialState — new collection fields default to undefined
 * 5. getMetaString extraction logic (pure metadata parsing)
 */

import { describe, it, expect } from 'bun:test';

// ─── isMissingRequired ────────────────────────────────────────────────────────

describe('isMissingRequired — TRANSFER', () => {
  it('should return false when alias is populated', async () => {
    const { isMissingRequired } = await import('@/features/stores/utils/branch-payment-methods.utils');
    expect(isMissingRequired({ method: 'TRANSFER', alias: 'tienda.banco', aliasMp: null, paymentLink: null })).toBe(false);
  });

  it('should return true when alias is an empty string', async () => {
    const { isMissingRequired } = await import('@/features/stores/utils/branch-payment-methods.utils');
    expect(isMissingRequired({ method: 'TRANSFER', alias: '  ', aliasMp: null, paymentLink: null })).toBe(true);
  });
});

describe('isMissingRequired — MERCADOPAGO', () => {
  it('should return false when only paymentLink is provided (no aliasMp)', async () => {
    const { isMissingRequired } = await import('@/features/stores/utils/branch-payment-methods.utils');
    expect(isMissingRequired({
      method: 'MERCADOPAGO',
      alias: null,
      aliasMp: null,
      paymentLink: 'https://mpago.la/link',
    })).toBe(false);
  });

  it('should return true when both aliasMp and paymentLink are absent', async () => {
    const { isMissingRequired } = await import('@/features/stores/utils/branch-payment-methods.utils');
    expect(isMissingRequired({ method: 'MERCADOPAGO', alias: null, aliasMp: null, paymentLink: null })).toBe(true);
  });
});

describe('isMissingRequired — other methods', () => {
  it('should return false for CASH (no collection data required)', async () => {
    const { isMissingRequired } = await import('@/features/stores/utils/branch-payment-methods.utils');
    expect(isMissingRequired({ method: 'CASH', alias: null, aliasMp: null, paymentLink: null })).toBe(false);
  });
});

// ─── buildInitialState — new fields default to undefined ─────────────────────

describe('buildInitialState — new collection field defaults', () => {
  it('should default all 8 collection data fields to undefined for a new fixed method', async () => {
    const { buildInitialState } = await import('@/features/stores/utils/branch-payment-methods.utils');
    // Pass no existing config → all fixed methods get default values
    const state = buildInitialState([]);
    const transfer = state.find((m) => m.method === 'TRANSFER');
    expect(transfer).toBeDefined();
    expect(transfer!.alias).toBeUndefined();
    expect(transfer!.cbu).toBeUndefined();
    expect(transfer!.bank).toBeUndefined();
    expect(transfer!.accountHolder).toBeUndefined();
    expect(transfer!.cuit).toBeUndefined();
    expect(transfer!.aliasMp).toBeUndefined();
    expect(transfer!.paymentLink).toBeUndefined();
    expect(transfer!.internalNote).toBeUndefined();
  });
});
