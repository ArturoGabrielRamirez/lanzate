/**
 * getMpAccountBalance Tests
 *
 * Verifies the fetch wrapper against MP's balance endpoint.
 * mpHttpClient is mocked — no real HTTP calls.
 */

import { describe, it, expect, mock } from 'bun:test';

const MOCK_BALANCE = {
  available_balance: 1500.5,
  unavailable_balance: 200.0,
  total_amount: 1700.5,
  currency_id: 'ARS',
};

let mockOk = true;
let mockStatus = 200;

mock.module('@/features/marketplace/utils/mp-http-client', () => ({
  mpHttpClient: async (_url: string, _token: string) => ({
    ok: mockOk,
    status: mockStatus,
    json: async () => MOCK_BALANCE,
  }),
}));

import { getMpAccountBalance } from '@/features/marketplace/utils/get-mp-account-balance';

describe('getMpAccountBalance', () => {
  it('returns MpAccountBalance when MP API responds with 200', async () => {
    mockOk = true;
    mockStatus = 200;

    const result = await getMpAccountBalance('test-access-token');

    expect(result.available_balance).toBe(1500.5);
    expect(result.unavailable_balance).toBe(200.0);
    expect(result.total_amount).toBe(1700.5);
    expect(result.currency_id).toBe('ARS');
  });

  it('throws with status code when MP API responds with a non-ok status', async () => {
    mockOk = false;
    mockStatus = 401;

    await expect(getMpAccountBalance('bad-token')).rejects.toThrow('MP balance API error: 401');
  });
});
