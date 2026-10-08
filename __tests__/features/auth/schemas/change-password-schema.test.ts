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
});
