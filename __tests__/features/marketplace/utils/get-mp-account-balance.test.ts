/**
 * getMpAccountBalance Tests
 *
 * Verifies the fetch wrapper against MP's balance endpoint.
 * Global fetch is mocked — no real HTTP calls.
 */

import { describe, it, expect, beforeEach, mock } from 'bun:test';

import { getMpAccountBalance } from '@/features/marketplace/utils/get-mp-account-balance';

const MOCK_BALANCE = {
  available_balance: 1500.5,
  unavailable_balance: 200.0,
  total_amount: 1700.5,
  currency_id: 'ARS',
};

let mockFetchOk = true;
let mockFetchStatus = 200;

mock.module('node-fetch', () => ({}));

beforeEach(() => {
  mockFetchOk = true;
  mockFetchStatus = 200;

  globalThis.fetch = async (_url: string, _opts?: RequestInit) => ({
    ok: mockFetchOk,
    status: mockFetchStatus,
    json: async () => MOCK_BALANCE,
  }) as Response;
});

describe('getMpAccountBalance', () => {
  it('returns MpAccountBalance when MP API responds with 200', async () => {
    const result = await getMpAccountBalance('test-access-token');

    expect(result.available_balance).toBe(1500.5);
    expect(result.unavailable_balance).toBe(200.0);
    expect(result.total_amount).toBe(1700.5);
    expect(result.currency_id).toBe('ARS');
  });

  it('throws with status code when MP API responds with a non-ok status', async () => {
    mockFetchOk = false;
    mockFetchStatus = 401;

    expect(getMpAccountBalance('bad-token')).rejects.toThrow('MP balance API error: 401');
  });
});
