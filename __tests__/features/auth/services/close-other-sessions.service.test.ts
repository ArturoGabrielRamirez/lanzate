/**
 * closeOtherSessionsService Tests
 *
 * The service closes every session of the account except the current one
 * (signOut scope 'others', fixed), then checks the current session is alive
 * with getUser(). It returns a boolean and never throws. Supabase is a double.
 */

import { describe, it, expect, mock, beforeEach, afterEach, spyOn } from 'bun:test';

import { closeOtherSessionsService } from '@/features/auth/services/close-other-sessions.service';

import type { SupabaseClient } from '@supabase/supabase-js';

const FIXED_LOG = '[closeOtherSessionsService] Could not close the other sessions';

const signOut = mock(async (..._args: unknown[]) => ({ error: null as unknown }));
const getUser = mock(async () => ({ data: { user: { id: 'u1' } as unknown }, error: null as unknown }));
const admin = { signOut: mock(async () => ({ error: null })) };

function asClient() {
  return { auth: { signOut, getUser, admin } } as unknown as SupabaseClient;
}

let errorSpy: ReturnType<typeof spyOn>;

beforeEach(() => {
  signOut.mockReset();
  getUser.mockReset();
  admin.signOut.mockReset();
  signOut.mockResolvedValue({ error: null });
  getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
  errorSpy = spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  errorSpy.mockRestore();
});

describe('closeOtherSessionsService', () => {
  it('calls signOut exactly once with only { scope: "others" }', async () => {
    await closeOtherSessionsService(asClient());

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(signOut.mock.calls[0]).toEqual([{ scope: 'others' }]);
    expect(signOut.mock.calls[0]).toHaveLength(1);
  });

  it('returns true when signOut and getUser both succeed, calling getUser once', async () => {
    const result = await closeOtherSessionsService(asClient());

    expect(result).toBe(true);
    expect(getUser).toHaveBeenCalledTimes(1);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('returns false with one fixed log line when signOut returns an error, without calling getUser', async () => {
    signOut.mockResolvedValue({ error: new Error('boom for alice@example.com') });

    const result = await closeOtherSessionsService(asClient());

    expect(result).toBe(false);
    expect(getUser).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy.mock.calls[0]).toEqual([FIXED_LOG]);
  });

  it('returns false with one fixed log line when getUser returns an error', async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: new Error('jwt for alice@example.com') });

    const result = await closeOtherSessionsService(asClient());

    expect(result).toBe(false);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy.mock.calls[0]).toEqual([FIXED_LOG]);
  });

  it('returns false when getUser fails with AuthSessionMissingError', async () => {
    const { AuthSessionMissingError } = await import('@supabase/supabase-js');
    getUser.mockResolvedValue({ data: { user: null }, error: new AuthSessionMissingError() });

    const result = await closeOtherSessionsService(asClient());

    expect(result).toBe(false);
    expect(errorSpy.mock.calls).toEqual([[FIXED_LOG]]);
  });

  it('returns false without throwing when signOut throws', async () => {
    signOut.mockRejectedValue(new Error('network down alice@example.com'));

    const result = await closeOtherSessionsService(asClient());

    expect(result).toBe(false);
    expect(getUser).not.toHaveBeenCalled();
    expect(errorSpy.mock.calls).toEqual([[FIXED_LOG]]);
  });

  it('returns false without throwing when getUser throws', async () => {
    getUser.mockRejectedValue(new Error('network down alice@example.com'));

    const result = await closeOtherSessionsService(asClient());

    expect(result).toBe(false);
    expect(errorSpy.mock.calls).toEqual([[FIXED_LOG]]);
  });

  it('never logs emails, ids or error messages (fixed single-argument line)', async () => {
    signOut.mockResolvedValue({ error: new Error('secret alice@example.com id-123') });
    await closeOtherSessionsService(asClient());
    signOut.mockResolvedValue({ error: null });
    getUser.mockResolvedValue({ data: { user: null }, error: new Error('secret alice@example.com id-123') });
    await closeOtherSessionsService(asClient());

    const logged = JSON.stringify(errorSpy.mock.calls);
    expect(logged).not.toContain('alice@example.com');
    expect(logged).not.toContain('id-123');
    expect(logged).not.toContain('secret');
    for (const call of errorSpy.mock.calls) {
      expect(call).toHaveLength(1);
    }
  });

  it('never uses the admin API', async () => {
    await closeOtherSessionsService(asClient());
    signOut.mockResolvedValue({ error: new Error('x') });
    await closeOtherSessionsService(asClient());

    expect(admin.signOut).not.toHaveBeenCalled();
  });
});
