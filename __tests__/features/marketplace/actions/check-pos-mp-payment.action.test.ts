/**
 * checkPosMpPaymentAction Tests
 *
 * Verifies auth-gating and payment status detection logic.
 * MP SDK and auth utils are mocked — no real API calls or DB access.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

mock.module('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));

// --- Auth mocks ---
let mockAuthUser: { id: string; email: string } | null = { id: 'user-1', email: 'test@test.com' };
let mockStoreAccess: { store: { ownerId: string } } | null = { store: { ownerId: 'owner-1' } };

mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => {
    if (!mockAuthUser) throw new Error('NOT_AUTHENTICATED');
    return { dbUser: mockAuthUser };
  },
}));

mock.module('@/features/stores/services/require-store-access.service', () => ({
  requireStoreAccessForAction: async () => {
    if (!mockStoreAccess) throw new Error('NO_ACCESS');
    return mockStoreAccess;
  },
}));

mock.module('@/features/marketplace/services/resolve-seller-checkout-credentials.service', () => ({
  resolveSellerCheckoutCredentialsService: async () => ({
    accessToken: 'test-token',
    marketplaceFee: 0,
  }),
}));

// --- MP MerchantOrder mock ---
let mockMerchantOrderElements: Array<{ paid_amount: number; total_amount: number }> = [];

mock.module('mercadopago', () => ({
  MerchantOrder: class {
    search() {
      return Promise.resolve({ elements: mockMerchantOrderElements });
    }
  },
  MercadoPagoConfig: class {},
}));

mock.module('@/features/marketplace/utils/get-mercadopago-config-for-token', () => ({
  getMercadoPagoConfigForToken: () => ({}),
}));

import { checkPosMpPaymentAction } from '@/features/marketplace/actions/check-pos-mp-payment.action';

beforeEach(() => {
  mockAuthUser = { id: 'user-1', email: 'test@test.com' };
  mockStoreAccess = { store: { ownerId: 'owner-1' } };
  mockMerchantOrderElements = [];
});

describe('checkPosMpPaymentAction', () => {
  it('returns status paid when paid_amount >= total_amount', async () => {
    mockMerchantOrderElements = [{ paid_amount: 1500, total_amount: 1500 }];

    const result = await checkPosMpPaymentAction('store-1', 'pref-1');

    expect(result.hasError).toBeFalsy();
    expect(result.payload?.status).toBe('paid');
    expect(result.payload?.paidAmount).toBe(1500);
  });

  it('returns status pending when no order meets the threshold', async () => {
    mockMerchantOrderElements = [{ paid_amount: 0, total_amount: 1500 }];

    const result = await checkPosMpPaymentAction('store-1', 'pref-1');

    expect(result.hasError).toBeFalsy();
    expect(result.payload?.status).toBe('pending');
    expect(result.payload?.paidAmount).toBe(0);
  });

  it('returns hasError when unauthenticated', async () => {
    mockAuthUser = null;

    const result = await checkPosMpPaymentAction('store-1', 'pref-1');

    expect(result.hasError).toBe(true);
  });

  it('returns hasError on MP API exception', async () => {
    mock.module('mercadopago', () => ({
      MerchantOrder: class {
        search() {
          return Promise.reject(new Error('MP API error'));
        }
      },
      MercadoPagoConfig: class {},
    }));

    const result = await checkPosMpPaymentAction('store-1', 'pref-1');

    expect(result.hasError).toBe(true);
  });
});
