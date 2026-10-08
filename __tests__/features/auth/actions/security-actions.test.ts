/**
 * Security Actions Tests
 *
 * Verifies that handleChangePasswordAction and handleSetupPasswordAction
 * return correct error shapes when validation fails, without requiring a
 * live Supabase session. Tests focus on schema validation behavior through
 * the actionWrapper.
 */

import { describe, it, expect } from 'bun:test';

describe('handleChangePasswordAction - input validation', () => {
  it('should return hasError=true when currentPassword is missing', async () => {
    const { handleChangePasswordAction } = await import(
      '@/features/auth/actions/handle-change-password.action'
    );

    const result = await handleChangePasswordAction({
      currentPassword: '',
      password: 'NewPassword123',
      confirmPassword: 'NewPassword123',
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });

  it('should return hasError=true when passwords do not match', async () => {
    const { handleChangePasswordAction } = await import(
      '@/features/auth/actions/handle-change-password.action'
    );

    const result = await handleChangePasswordAction({
      currentPassword: 'OldPassword123',
      password: 'NewPassword123',
      confirmPassword: 'DifferentPassword999',
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });
});

describe('handleSetupPasswordAction - input validation', () => {
  it('should return hasError=true when password is too weak', async () => {
    const { handleSetupPasswordAction } = await import(
      '@/features/auth/actions/handle-setup-password.action'
    );

    // Password missing uppercase and number
    const result = await handleSetupPasswordAction({
      password: 'weakpass',
      confirmPassword: 'weakpass',
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });

  it('should return hasError=true when confirmPassword does not match', async () => {
    const { handleSetupPasswordAction } = await import(
      '@/features/auth/actions/handle-setup-password.action'
    );

    const result = await handleSetupPasswordAction({
      password: 'StrongPass123',
      confirmPassword: 'DifferentPass456',
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });
});
