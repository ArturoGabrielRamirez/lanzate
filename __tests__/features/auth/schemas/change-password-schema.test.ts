/**
 * Change Password Schema Tests
 *
 * Verifies that changePasswordSchema enforces the correct validation rules:
 * - currentPassword: required (no strength rules)
 * - password: required with strength validation (8+ chars, uppercase, number)
 * - confirmPassword: required and must match password
 */

import { describe, it, expect } from 'bun:test';

import { changePasswordSchema } from '@/features/auth/schemas/auth.schema';

describe('changePasswordSchema', () => {
  it('should reject empty currentPassword', async () => {
    await expect(
      changePasswordSchema.validate({
        currentPassword: '',
        password: 'NewPassword123',
        confirmPassword: 'NewPassword123',
      })
    ).rejects.toThrow();
  });

  it('should reject new password without uppercase letter or number', async () => {
    // No uppercase
    await expect(
      changePasswordSchema.validate({
        currentPassword: 'anything',
        password: 'password123',
        confirmPassword: 'password123',
      })
    ).rejects.toThrow();

    // No number
    await expect(
      changePasswordSchema.validate({
        currentPassword: 'anything',
        password: 'Password',
        confirmPassword: 'Password',
      })
    ).rejects.toThrow();
  });

  it('should reject mismatched confirmPassword', async () => {
    await expect(
      changePasswordSchema.validate({
        currentPassword: 'anything',
        password: 'NewPassword123',
        confirmPassword: 'DifferentPassword123',
      })
    ).rejects.toThrow();
  });

  it('should pass validation with valid input', async () => {
    const result = await changePasswordSchema.validate({
      currentPassword: 'OldPassword123',
      password: 'NewPassword456',
      confirmPassword: 'NewPassword456',
    });

    expect(result.currentPassword).toBe('OldPassword123');
    expect(result.password).toBe('NewPassword456');
    expect(result.confirmPassword).toBe('NewPassword456');
  });

  // --- "new password must differ from the current one" rule ---

  /** Validates with abortEarly:false and returns the errors per field. */
  async function errorsByField(input: Record<string, unknown>) {
    try {
      await changePasswordSchema.validate(input, { abortEarly: false });
      return {} as Record<string, string[]>;
    } catch (err) {
      const byField: Record<string, string[]> = {};
      for (const inner of (err as { inner: { path: string; message: string }[] }).inner) {
        (byField[inner.path] ??= []).push(inner.message);
      }
      return byField;
    }
  }

  const MUST_DIFFER = 'auth.validation.password.mustDiffer';

  it('both empty: currentPassword is required and the first password error is not mustDiffer', async () => {
    const errors = await errorsByField({ currentPassword: '', password: '', confirmPassword: '' });

    expect(errors.currentPassword).toContain('auth.validation.password.required');
    expect(errors.password?.[0]).toBe('auth.validation.password.minLength');
    expect(errors.password?.[0]).not.toBe(MUST_DIFFER);
  });

  it('new password undefined: the first password error is required, not mustDiffer', async () => {
    const errors = await errorsByField({ currentPassword: 'OldPassword123', confirmPassword: 'x' });

    expect(errors.password?.[0]).toBe('auth.validation.password.required');
    expect(errors.password?.[0]).not.toBe(MUST_DIFFER);
  });

  it('equal but weak: the first password error is a strength one', async () => {
    const errors = await errorsByField({
      currentPassword: 'password',
      password: 'password',
      confirmPassword: 'password',
    });

    expect(errors.password?.[0]).toBe('auth.validation.password.uppercase');
    expect(errors.password?.[0]).not.toBe(MUST_DIFFER);
  });

  it('equal and strong: password gets mustDiffer', async () => {
    const errors = await errorsByField({
      currentPassword: 'OldPassword123',
      password: 'OldPassword123',
      confirmPassword: 'OldPassword123',
    });

    expect(errors.password).toEqual([MUST_DIFFER]);
    expect(errors.currentPassword).toBeUndefined();
    expect(errors.confirmPassword).toBeUndefined();
  });

  it('equal and strong: validate rejects with the mustDiffer message', async () => {
    await expect(
      changePasswordSchema.validate({
        currentPassword: 'OldPassword123',
        password: 'OldPassword123',
        confirmPassword: 'OldPassword123',
      })
    ).rejects.toThrow(MUST_DIFFER);
  });

  it('different passwords: no errors at all', async () => {
    const errors = await errorsByField({
      currentPassword: 'OldPassword123',
      password: 'NewPassword456',
      confirmPassword: 'NewPassword456',
    });

    expect(errors).toEqual({});
  });

  it('empty currentPassword with a valid new one: only currentPassword errors, no mustDiffer', async () => {
    const errors = await errorsByField({
      currentPassword: '',
      password: 'NewPassword456',
      confirmPassword: 'NewPassword456',
    });

    expect(errors.password).toBeUndefined();
    expect(errors.currentPassword).toEqual(['auth.validation.password.required']);
  });

  it('different casing passes (strict equality)', async () => {
    const errors = await errorsByField({
      currentPassword: 'OldPassword123',
      password: 'OLDPASSWORD123',
      confirmPassword: 'OLDPASSWORD123',
    });

    expect(errors).toEqual({});
  });

  it('an extra trailing space passes (no trim)', async () => {
    const errors = await errorsByField({
      currentPassword: 'OldPassword123',
      password: 'OldPassword123 ',
      confirmPassword: 'OldPassword123 ',
    });

    expect(errors).toEqual({});
  });
});
