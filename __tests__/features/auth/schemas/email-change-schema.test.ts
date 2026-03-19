/**
 * Email Change Schema Tests
 *
 * Verifies that emailChangeSchema enforces the correct validation rules:
 * - newEmail: required, valid email format
 * - currentPassword: required (no strength rules, just presence)
 *
 * No mocks required — yup schemas are pure synchronous objects.
 */

import { describe, it, expect } from 'bun:test';

import { AUTH_VALIDATION_MESSAGES } from '@/features/auth/constants/messages';
import { emailChangeSchema } from '@/features/auth/schemas/auth.schema';

describe('emailChangeSchema', () => {
  it('should pass validation with valid input', async () => {
    const result = await emailChangeSchema.validate({
      newEmail: 'new@example.com',
      currentPassword: 'MyPassword123',
    });

    expect(result.newEmail).toBe('new@example.com');
    expect(result.currentPassword).toBe('MyPassword123');
  });

  it('should fail with the correct key when newEmail is missing', async () => {
    await expect(
      emailChangeSchema.validate({
        newEmail: '',
        currentPassword: 'MyPassword123',
      })
    ).rejects.toThrow(AUTH_VALIDATION_MESSAGES.NEW_EMAIL_REQUIRED);
  });

  it('should fail with the correct key when currentPassword is missing', async () => {
    await expect(
      emailChangeSchema.validate({
        newEmail: 'new@example.com',
        currentPassword: '',
      })
    ).rejects.toThrow(AUTH_VALIDATION_MESSAGES.PASSWORD_REQUIRED);
  });
});
