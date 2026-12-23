/**
 * Marketplace commission by plan.
 *
 * FREE pays 1% to Lanzate (it was 2% until the rate review of 2026-12); PRO and ENTERPRISE
 * already pay a subscription and are charged nothing. The legal texts do not write the
 * percentage, so this constant is the single source of truth.
 */

import { describe, expect, it } from 'bun:test';

import { MARKETPLACE_COMMISSION_BY_PLAN } from '@/features/marketplace/constants/commission.constants';

describe('MARKETPLACE_COMMISSION_BY_PLAN', () => {
  it('charges FREE plans 1%', () => {
    expect(MARKETPLACE_COMMISSION_BY_PLAN.FREE).toBe(0.01);
  });

  it('charges PRO and ENTERPRISE nothing', () => {
    expect(MARKETPLACE_COMMISSION_BY_PLAN.PRO).toBe(0);
    expect(MARKETPLACE_COMMISSION_BY_PLAN.ENTERPRISE).toBe(0);
  });

  it('turns an ARS 10.000 order into ARS 100 of fee without IVA and ARS 121 with 21% IVA', () => {
    // Same arithmetic as resolve-seller-checkout-credentials.service.ts
    const fee = (total: number, vatRate: number) =>
      Math.round(total * MARKETPLACE_COMMISSION_BY_PLAN.FREE * (1 + vatRate) * 100) / 100;

    expect(fee(10000, 0)).toBe(100);
    expect(fee(10000, 0.21)).toBe(121);
  });
});
