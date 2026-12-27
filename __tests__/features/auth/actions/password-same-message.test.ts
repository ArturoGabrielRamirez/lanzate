/**
 * "Same password" messages Tests
 *
 * - Profile (handleChangePasswordAction): a new password equal to the current one is
 *   rejected by the schema BEFORE any Supabase call, session closing or activity log.
 *   A Supabase `same_password` error (fallback) becomes the clear message; any other
 *   error stays generic.
 * - Recovery (handleResetPasswordAction): `same_password` becomes the neutral message;
 *   any other error stays generic.
 * - The three new message keys exist in es and en (separate test).
 *
 * Same Supabase double style as password-sessions.test.ts. No network, no database.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, it, expect, mock, beforeEach, afterEach, spyOn } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

mock.module('next/cache', () => ({
  revalidatePath: mock(() => {}),
}));

mock.module('next-intl/server', () => ({
  getLocale: async () => 'es',
  getTranslations: async () => (key: string) => key,
}));

mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', {
  requireAuth: mock(async () => ({
    authUser: { id: 'supabase-user-id', email: 'current@example.com', user_metadata: {} },
    dbUser: { id: 'db-user-id', email: 'current@example.com' },
  })),
}));

const signInWithPassword = mock(async (..._a: unknown[]) => ({ error: null as unknown }));
const updateUser = mock(async (..._a: unknown[]) => ({ error: null as unknown }));
const signOut = mock(async (..._a: unknown[]) => ({ error: null as unknown }));
const getUser = mock(async () => ({ data: { user: { id: 'supabase-user-id' } as unknown }, error: null as unknown }));

mock.module('@/lib/supabase/server', () => ({
  createClient: mock(async () => ({
    auth: { signInWithPassword, updateUser, signOut, getUser },
  })),
}));

const ensureDbUserService = mock(async (..._a: unknown[]) => ({ id: 'db-user-id' }));

mock.module('@/features/auth/services', () => mockBarrelExports('features/auth/services/index.ts', {
  ensureDbUserService,
}));

const fireLog = mock((..._a: unknown[]) => {});
mock.module('@/features/global/utils/fire-log', () => ({ fireLog }));

const changeInput = {
  currentPassword: 'OldPassword123',
  password: 'NewPassword456',
  confirmPassword: 'NewPassword456',
};
const sameInput = {
  currentPassword: 'OldPassword123',
  password: 'OldPassword123',
  confirmPassword: 'OldPassword123',
};
const resetInput = { password: 'NewPassword456', confirmPassword: 'NewPassword456' };

const samePasswordError = { code: 'same_password', status: 422, message: 'New password should be different from the old password.' };

let errorSpy: ReturnType<typeof spyOn>;

beforeEach(() => {
  for (const m of [signInWithPassword, updateUser, signOut, getUser, ensureDbUserService, fireLog]) m.mockReset();
  signInWithPassword.mockResolvedValue({ error: null });
  updateUser.mockResolvedValue({ error: null });
  signOut.mockResolvedValue({ error: null });
  getUser.mockResolvedValue({ data: { user: { id: 'supabase-user-id' } }, error: null });
  ensureDbUserService.mockResolvedValue({ id: 'db-user-id' });
  errorSpy = spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  errorSpy.mockRestore();
});

describe('handleChangePasswordAction (profile): same password', () => {
  it('equal passwords: rejected by the schema, nothing external is called', async () => {
    const { handleChangePasswordAction } = await import('@/features/auth/actions/handle-change-password.action');

    const result = await handleChangePasswordAction(sameInput);

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.validation.password.mustDiffer');
    expect(signInWithPassword).not.toHaveBeenCalled();
    expect(updateUser).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
    expect(getUser).not.toHaveBeenCalled();
    expect(fireLog).not.toHaveBeenCalled();
  });

  it('different passwords: succeeds as before, in the usual order', async () => {
    const order: string[] = [];
    signInWithPassword.mockImplementation((async () => { order.push('signInWithPassword'); return { error: null }; }) as never);
    updateUser.mockImplementation((async () => { order.push('updateUser'); return { error: null }; }) as never);
    signOut.mockImplementation((async () => { order.push('signOut'); return { error: null }; }) as never);
    getUser.mockImplementation((async () => { order.push('getUser'); return { data: { user: { id: 'supabase-user-id' } }, error: null }; }) as never);
    const { handleChangePasswordAction } = await import('@/features/auth/actions/handle-change-password.action');

    const result = await handleChangePasswordAction(changeInput);

    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.success.passwordChange');
    expect(order).toEqual(['signInWithPassword', 'updateUser', 'signOut', 'getUser']);
    expect(fireLog).toHaveBeenCalledTimes(1);
  });

  it('fallback: updateUser answers same_password -> clear message, no signOut, no fireLog', async () => {
    updateUser.mockResolvedValue({ error: samePasswordError });
    const { handleChangePasswordAction } = await import('@/features/auth/actions/handle-change-password.action');

    const result = await handleChangePasswordAction(changeInput);

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.errors.samePassword');
    expect(signOut).not.toHaveBeenCalled();
    expect(getUser).not.toHaveBeenCalled();
    expect(fireLog).not.toHaveBeenCalled();
  });

  it('another code (weak_password) stays generic', async () => {
    updateUser.mockResolvedValue({ error: { code: 'weak_password', status: 422, message: 'weak' } });
    const { handleChangePasswordAction } = await import('@/features/auth/actions/handle-change-password.action');

    const result = await handleChangePasswordAction(changeInput);

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.errors.genericError');
    expect(signOut).not.toHaveBeenCalled();
    expect(fireLog).not.toHaveBeenCalled();
  });

  it('an error without code stays generic', async () => {
    updateUser.mockResolvedValue({ error: new Error('update failed') });
    const { handleChangePasswordAction } = await import('@/features/auth/actions/handle-change-password.action');

    const result = await handleChangePasswordAction(changeInput);

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.errors.genericError');
  });
});

describe('handleResetPasswordAction (recovery): same password', () => {
  it('same_password -> neutral message, nothing else runs', async () => {
    updateUser.mockResolvedValue({ error: samePasswordError });
    const { handleResetPasswordAction } = await import('@/features/auth/actions/handle-reset-password.action');

    const result = await handleResetPasswordAction(resetInput);

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.errors.samePasswordReset');
    expect(signOut).not.toHaveBeenCalled();
    expect(getUser).not.toHaveBeenCalled();
    expect(ensureDbUserService).not.toHaveBeenCalled();
    expect(fireLog).not.toHaveBeenCalled();
  });

  it('another error stays generic', async () => {
    updateUser.mockResolvedValue({ error: { code: 'weak_password', status: 422, message: 'weak' } });
    const { handleResetPasswordAction } = await import('@/features/auth/actions/handle-reset-password.action');

    const result = await handleResetPasswordAction(resetInput);

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.errors.genericError');
    expect(signOut).not.toHaveBeenCalled();
  });

  it('an error without code stays generic', async () => {
    updateUser.mockResolvedValue({ error: new Error('boom') });
    const { handleResetPasswordAction } = await import('@/features/auth/actions/handle-reset-password.action');

    const result = await handleResetPasswordAction(resetInput);

    expect(result.message).toBe('auth.errors.genericError');
  });

  it('success: auth.success.passwordReset', async () => {
    const { handleResetPasswordAction } = await import('@/features/auth/actions/handle-reset-password.action');

    const result = await handleResetPasswordAction(resetInput);

    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.success.passwordReset');
  });
});

describe('message files', () => {
  it('the three new keys exist in es and en, and the es text has no long dash', () => {
    for (const locale of ['es', 'en']) {
      const json = JSON.parse(readFileSync(join(process.cwd(), 'messages', `${locale}.json`), 'utf-8'));
      expect(typeof json.auth.validation.password.mustDiffer).toBe('string');
      expect(typeof json.auth.errors.samePassword).toBe('string');
      expect(typeof json.auth.errors.samePasswordReset).toBe('string');
      expect(json.auth.validation.password.mustDiffer.length).toBeGreaterThan(0);
      expect(json.auth.errors.samePassword.length).toBeGreaterThan(0);
      expect(json.auth.errors.samePasswordReset.length).toBeGreaterThan(0);
    }
    const es = JSON.parse(readFileSync(join(process.cwd(), 'messages', 'es.json'), 'utf-8'));
    for (const text of [es.auth.validation.password.mustDiffer, es.auth.errors.samePassword, es.auth.errors.samePasswordReset]) {
      expect(text).not.toContain('\u2014');
      expect(text).not.toContain('\u2013');
    }
  });
});
