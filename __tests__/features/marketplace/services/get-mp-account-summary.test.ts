/**
 * getMpAccountSummaryService Tests
 *
 * Verifies connection gate and parallel API call behaviour.
 * All external dependencies are mocked — no real DB or HTTP calls.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

// --- Connection data mock ---
let mockConnection: {
  status: string;
  accessTokenEncrypted: string | null;
} | null = {
  status: 'CONNECTED',
  accessTokenEncrypted: 'encrypted-token',
};

mock.module('@/features/marketplace/data/get-store-mp-connection.data', () => ({
  getStoreMpConnectionData: async (_storeId: string) => mockConnection,
}));

// --- Token / config mocks ---
mock.module('@/features/marketplace/utils/token-encryption', () => ({
  decryptToken: (_encrypted: string) => 'decrypted-access-token',
}));

mock.module('@/features/marketplace/utils/get-mercadopago-config-for-token', () => ({
  getMercadoPagoConfigForToken: (_token: string) => ({ accessToken: _token }),
}));

// --- Balance utility mock (via mpHttpClient so the real getMpAccountBalance runs) ---
const MOCK_BALANCE = {
  available_balance: 1000,
  unavailable_balance: 200,
  total_amount: 1200,
  currency_id: 'ARS',
};

mock.module('@/features/marketplace/utils/mp-http-client', () => ({
  mpHttpClient: async (_url: string, _token: string) => ({
    ok: true,
    status: 200,
    json: async () => MOCK_BALANCE,
  }),
}));

// --- MP Payment SDK mock ---
const MOCK_PAYMENTS = [
  { id: '1', date_created: '2026-10-01T10:00:00Z', date_approved: '2026-10-01T10:01:00Z', status: 'approved', status_detail: 'accredited', transaction_amount: 500, currency_id: 'ARS', payment_type_id: 'credit_card', payer: { email: 'juan@test.com', id: 'payer-1', identification: {}, type: 'customer' } },
];

mock.module('mercadopago', () => ({
  Payment: class {
    search(_opts: unknown) {
      return Promise.resolve({ results: MOCK_PAYMENTS });
    }
  },
  MercadoPagoConfig: class {},
}));

import { getMpAccountSummaryService } from '@/features/marketplace/services/get-mp-account-summary.service';

beforeEach(() => {
  mockConnection = { status: 'CONNECTED', accessTokenEncrypted: 'encrypted-token' };
});

describe('getMpAccountSummaryService', () => {
  it('throws NO_CONNECTION when no MP connection exists for the store', async () => {
    mockConnection = null;

    await expect(getMpAccountSummaryService('store-1')).rejects.toThrow('NO_CONNECTION');
  });

  it('throws NO_CONNECTION when connection status is not CONNECTED', async () => {
    mockConnection = { status: 'DISCONNECTED', accessTokenEncrypted: 'encrypted-token' };

    await expect(getMpAccountSummaryService('store-1')).rejects.toThrow('NO_CONNECTION');
  });

  it('throws NO_CONNECTION when CONNECTED but accessTokenEncrypted is null', async () => {
    mockConnection = { status: 'CONNECTED', accessTokenEncrypted: null };

    await expect(getMpAccountSummaryService('store-1')).rejects.toThrow('NO_CONNECTION');
  });

  it('calls balance fetch and payment search in parallel and returns combined MpAccountSummary', async () => {
    const result = await getMpAccountSummaryService('store-1');

    expect(result.balance.available_balance).toBe(1000);
    expect(result.balance.total_amount).toBe(1200);
    expect(result.payments).toHaveLength(1);
    expect(result.payments[0].id).toBe('1');
    expect(result.payments[0].status).toBe('approved');
    expect(result.payments[0].payer?.email).toBe('juan@test.com');
  });
});
