/**
 * Password actions + "close other sessions" Tests
 *
 * handleChangePasswordAction (profile) and handleResetPasswordAction (recovery)
 * must close the account's other sessions after a successful updateUser, with
 * the REAL closeOtherSessionsService and a Supabase double. A failed closing
 * never fails the action (the password already changed): it only switches to
 * the short success message. handleSetupPasswordAction is out of scope.
 *
 * The double answers getUser on ALL calls (mockResolvedValue, never Once).
 */

import { describe, it, expect, mock, beforeEach, afterEach, spyOn } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

const order: string[] = [];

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
const resetInput = { password: 'NewPassword456', confirmPassword: 'NewPassword456' };

let errorSpy: ReturnType<typeof spyOn>;

/** Default behaviour: succeed and record the call in `order`. */
function track(fn: ReturnType<typeof mock>, label: string, result: unknown) {
  fn.mockImplementation((async () => {
    order.push(label);
    return result;
  }) as never);
}

beforeEach(() => {
  order.length = 0;
  for (const m of [signInWithPassword, updateUser, signOut, getUser, ensureDbUserService, fireLog]) m.mockReset();
  track(signInWithPassword, 'signInWithPassword', { error: null });
  track(updateUser, 'updateUser', { error: null });
  track(signOut, 'signOut', { error: null });
  track(getUser, 'getUser', { data: { user: { id: 'supabase-user-id' } }, error: null });
  track(ensureDbUserService, 'ensureDbUserService', { id: 'db-user-id' });
  errorSpy = spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  errorSpy.mockRestore();
});

function expectOnlyOthersScope() {
  for (const call of signOut.mock.calls) {
    expect(call).toEqual([{ scope: 'others' }]);
  }
}

describe('handleChangePasswordAction (profile)', () => {
  it('success: signInWithPassword -> updateUser -> signOut others -> getUser, key passwordChange', async () => {
    const { handleChangePasswordAction } = await import('@/features/auth/actions/handle-change-password.action');

    const result = await handleChangePasswordAction(changeInput);

    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.success.passwordChange');
    expect(order).toEqual(['signInWithPassword', 'updateUser', 'signOut', 'getUser']);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(getUser).toHaveBeenCalledTimes(1);
    expectOnlyOthersScope();
    expect(fireLog).toHaveBeenCalledTimes(1);
  });

  it('reauthentication fails: nothing is closed and the service is not reached', async () => {
    signInWithPassword.mockResolvedValue({ error: new Error('bad password') });
    const { handleChangePasswordAction } = await import('@/features/auth/actions/handle-change-password.action');

    const result = await handleChangePasswordAction(changeInput);

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.errors.invalidCredentials');
    expect(updateUser).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
    expect(getUser).not.toHaveBeenCalled();
  });

  it('updateUser fails: nothing is closed', async () => {
    updateUser.mockResolvedValue({ error: new Error('update failed') });
    const { handleChangePasswordAction } = await import('@/features/auth/actions/handle-change-password.action');

    const result = await handleChangePasswordAction(changeInput);

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.errors.genericError');
    expect(signOut).not.toHaveBeenCalled();
    expect(getUser).not.toHaveBeenCalled();
    expect(fireLog).not.toHaveBeenCalled();
  });

  it('closing fails: still success with passwordChangeShort, password changed, fireLog fired', async () => {
    signOut.mockResolvedValue({ error: new Error('signOut failed') });
    const { handleChangePasswordAction } = await import('@/features/auth/actions/handle-change-password.action');

    const result = await handleChangePasswordAction(changeInput);

    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.success.passwordChangeShort');
    expect(updateUser).toHaveBeenCalledTimes(1);
    expect(getUser).not.toHaveBeenCalled();
    expect(fireLog).toHaveBeenCalledTimes(1);
    expectOnlyOthersScope();
  });

  it('closing throws: still success with passwordChangeShort', async () => {
    signOut.mockRejectedValue(new Error('network'));
    const { handleChangePasswordAction } = await import('@/features/auth/actions/handle-change-password.action');

    const result = await handleChangePasswordAction(changeInput);

    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.success.passwordChangeShort');
  });
});

describe('handleResetPasswordAction (recovery)', () => {
  it('success: updateUser -> signOut -> getUser (service) -> getUser (action) -> ensureDbUserService', async () => {
    const { handleResetPasswordAction } = await import('@/features/auth/actions/handle-reset-password.action');

    const result = await handleResetPasswordAction(resetInput);

    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.success.passwordReset');
    expect(order).toEqual(['updateUser', 'signOut', 'getUser', 'getUser', 'ensureDbUserService']);
    expect(signOut).toHaveBeenCalledTimes(1);
    expectOnlyOthersScope();
    expect(fireLog).toHaveBeenCalledTimes(1);
  });

  it('updateUser fails: nothing is closed', async () => {
    updateUser.mockResolvedValue({ error: new Error('update failed') });
    const { handleResetPasswordAction } = await import('@/features/auth/actions/handle-reset-password.action');

    const result = await handleResetPasswordAction(resetInput);

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.errors.genericError');
    expect(signOut).not.toHaveBeenCalled();
    expect(getUser).not.toHaveBeenCalled();
    expect(ensureDbUserService).not.toHaveBeenCalled();
  });

  it('closing fails: success with passwordResetShort, only the action getUser runs, ensureDbUserService still called', async () => {
    signOut.mockResolvedValue({ error: new Error('signOut failed') });
    const { handleResetPasswordAction } = await import('@/features/auth/actions/handle-reset-password.action');

    const result = await handleResetPasswordAction(resetInput);

    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.success.passwordResetShort');
    expect(getUser).toHaveBeenCalledTimes(1);
    expect(ensureDbUserService).toHaveBeenCalledTimes(1);
  });

  it('the service getUser fails: success with passwordResetShort (action getUser still answers)', async () => {
    let calls = 0;
    getUser.mockImplementation((async () => {
      calls += 1;
      return calls === 1
        ? { data: { user: null }, error: new Error('session missing') }
        : { data: { user: { id: 'supabase-user-id' } }, error: null };
    }) as never);
    const { handleResetPasswordAction } = await import('@/features/auth/actions/handle-reset-password.action');

    const result = await handleResetPasswordAction(resetInput);

    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.success.passwordResetShort');
    expect(getUser).toHaveBeenCalledTimes(2);
  });

  it('ensureDbUserService throws: still success, and the closing had already been done', async () => {
    ensureDbUserService.mockRejectedValue(new Error('no users row'));
    const { handleResetPasswordAction } = await import('@/features/auth/actions/handle-reset-password.action');

    const result = await handleResetPasswordAction(resetInput);

    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.success.passwordReset');
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(fireLog).not.toHaveBeenCalled();
  });
});

describe('handleSetupPasswordAction (out of scope)', () => {
  it('does not close any session', async () => {
    const { handleSetupPasswordAction } = await import('@/features/auth/actions/handle-setup-password.action');

    const result = await handleSetupPasswordAction(resetInput);

    expect(result.hasError).toBe(false);
    expect(updateUser).toHaveBeenCalledTimes(1);
    expect(signOut).not.toHaveBeenCalled();
    expect(getUser).not.toHaveBeenCalled();
  });
});
